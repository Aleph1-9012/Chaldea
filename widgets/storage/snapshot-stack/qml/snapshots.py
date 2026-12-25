# SPDX-License-Identifier: 0BSD
"""Small local history for one explicitly selected text file at a time."""

import json
import os
import select
import sqlite3
import stat
import sys
from datetime import datetime
from pathlib import Path

LIMIT = 512 * 1024


def send(**event):
    print(json.dumps(event), flush=True)


def signature(info):
    return info.st_dev, info.st_ino, info.st_mtime_ns, info.st_size


def read_text(path):
    with open(path, "rb", opener=lambda name, flags: os.open(name, flags | os.O_NONBLOCK | os.O_NOFOLLOW)) as f:
        info = os.fstat(f.fileno())
        if not stat.S_ISREG(info.st_mode) or info.st_size > LIMIT:
            raise ValueError("Choose a regular text file up to 512 KiB.")
        data = f.read(LIMIT + 1)
        if len(data) > LIMIT or b"\0" in data:
            raise ValueError("Choose a UTF-8 text file up to 512 KiB.")
        if signature(info) != signature(os.fstat(f.fileno())):
            raise ValueError("File is being saved. Try again.")
    return data.decode("utf-8"), signature(info)


def describe(row, previous):
    key, modified, body = row
    stamp = datetime.fromtimestamp(modified)
    lines = body.splitlines()
    old = previous.splitlines()
    first = 0
    while first < min(len(lines), len(old)) and lines[first] == old[first]:
        first += 1
    tail = 0
    while tail < min(len(lines), len(old)) - first and lines[-1-tail] == old[-1-tail]:
        tail += 1
    before = old[first:len(old)-tail]
    after = lines[first:len(lines)-tail]

    def excerpt(block):
        return next((s.strip()[:160] for s in block if s.strip()), "␣" if block else "")

    return dict(key=key, time=stamp.strftime("%H:%M"), date=stamp.strftime("%b %d"),
                old=excerpt(before), next=excerpt(after), line=first+1)


class History:
    def __init__(self):
        state = Path(os.environ.get("XDG_STATE_HOME") or Path.home() / ".local/state")
        folder = state / "chaldea/snapshot-stack"
        folder.mkdir(mode=0o700, parents=True, exist_ok=True)
        info = folder.lstat()
        if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or info.st_mode & 0o077:
            raise ValueError("Snapshot storage needs a private directory.")
        self.db = sqlite3.connect(folder / "history.sqlite3")
        self.db.execute("CREATE TABLE IF NOT EXISTS versions (id INTEGER PRIMARY KEY AUTOINCREMENT, path TEXT, modified REAL, body TEXT)")
        self.db.execute("CREATE TABLE IF NOT EXISTS watch (id INTEGER PRIMARY KEY, path TEXT)")
        row = self.db.execute("SELECT path FROM watch WHERE id=1").fetchone()
        self.path = row[0] if row else ""
        self.last = None
        self.copy = None

    def publish(self, background=False):
        if not self.path:
            send(path="", versions=[])
            return
        path = Path(self.path)
        rows = self.db.execute("SELECT id,modified,body FROM versions WHERE path=? ORDER BY id", (self.path,)).fetchall()
        items = [describe(row, rows[i-1][2] if i else "") for i, row in enumerate(rows)]
        send(path=self.path, name=path.name, versions=items, background=background)

    def scan(self, target=None):
        path = target or self.path
        if not path:
            return
        if not target and signature(os.lstat(path)) == self.last:
            return
        text, current = read_text(path)
        row = self.db.execute("SELECT body FROM versions WHERE path=? ORDER BY id DESC LIMIT 1", (path,)).fetchone()
        changed = not row or row[0] != text
        with self.db:
            if changed:
                self.db.execute("INSERT INTO versions(path,modified,body) VALUES (?,?,?)", (path, current[2]/1e9, text))
                self.db.execute("DELETE FROM versions WHERE path=? AND id NOT IN (SELECT id FROM versions WHERE path=? ORDER BY id DESC LIMIT 6)", (path, path))
            if target:
                self.db.execute("INSERT OR REPLACE INTO watch VALUES (1,?)", (path,))
        self.path, self.last = path, current
        if target or changed:
            self.publish(background=target is None)

    def restore(self, key):
        if self.copy:
            raise ValueError("Undo the existing copy first.")
        row = self.db.execute("SELECT body FROM versions WHERE path=? AND id=?", (self.path, key)).fetchone()
        if not row:
            raise ValueError("That version has expired. Return to the stack.")
        path = self.path + ".restored"
        try:
            with open(path, "xb") as f:
                f.write(row[0].encode("utf-8"))
                f.flush()
                self.copy = path, signature(os.fstat(f.fileno())), row[0]
        except FileExistsError:
            raise ValueError("A .restored file already exists. Move it first.") from None
        send(restored=key, destination=path)

    def undo(self):
        if not self.copy:
            raise ValueError("There is no copy to undo.")
        path, created, body = self.copy
        self.copy = None
        if not os.path.lexists(path):
            send(undone=True)
            return
        if signature(os.lstat(path)) != created or read_text(path) != (body, created):
            send(kept=True)
            return
        os.unlink(path)
        send(undone=True)

    def handle(self, request):
        action = request["action"]
        if action == "track":
            if self.copy:
                raise ValueError("Undo or keep the current copy before switching files.")
            path = Path(request["path"]).expanduser().resolve(strict=True)
            self.scan(str(path))
        elif action == "restore":
            self.restore(request["key"])
        elif action == "undo":
            self.undo()
        elif action == "keep":
            self.copy = None
            send(kept=True)


def main():
    os.umask(0o077)
    history = History()
    history.publish()
    failure = None
    while True:
        ready, _, _ = select.select([sys.stdin], [], [], 2)
        try:
            if ready:
                line = sys.stdin.readline()
                if not line:
                    break
                history.handle(json.loads(line))
            else:
                history.scan()
                failure = None
        except (ValueError, RuntimeError, OSError, sqlite3.Error) as error:
            if ready or failure != str(error):
                send(error=str(error), background=not ready)
            failure = str(error)


if __name__ == "__main__":
    try:
        main()
    except (OSError, sqlite3.Error, ValueError) as error:
        send(error=str(error))
