# SPDX-License-Identifier: 0BSD
"""List folder metadata and reveal a selected file in the desktop file manager."""
import json
import os
import stat
import subprocess
import sys
from datetime import datetime
from itertools import islice
from pathlib import Path

PAGE_SIZE = 7
MAX_ENTRIES = 20000


def reveal(filename):
    path = Path(filename)
    if not path.is_absolute() or not path.parent.is_dir():
        return dict(error="The containing folder is no longer available.")

    # ShowItems takes an array of URIs. Keep the file path out of shell syntax.
    service = "org.freedesktop.FileManager1"
    try:
        subprocess.run(
            ["gdbus", "call", "--session", "--dest", service,
             "--object-path", "/org/freedesktop/FileManager1",
             "--method", service + ".ShowItems", json.dumps([path.as_uri()]), ""],
            check=True, timeout=6, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
        )
    except (OSError, subprocess.SubprocessError):
        # A desktop without ShowItems can still display the containing folder.
        try:
            subprocess.run(["xdg-open", str(path.parent)], check=True,
                           stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except (OSError, subprocess.SubprocessError):
            return dict(error="Could not open the containing folder.")
    return dict(ok=True)


def directory(path):
    path = os.path.expanduser(path or "~")
    if not os.path.isabs(path):
        path = os.path.join(os.path.expanduser("~"), path)
    return os.path.abspath(path)


def child_count(path, hidden):
    try:
        with os.scandir(path) as children:
            names = (item for item in children if hidden or not item.name.startswith("."))
            return sum(1 for _ in islice(names, 1001))
    except OSError:
        return -1


def describe(entry, hidden):
    path = entry.path
    item = dict(name=entry.name, path=path, folder=False, count=-1, openable=False)
    try:
        info = entry.stat(follow_symlinks=False)
    except OSError:
        return dict(item, kind="Unavailable")

    if stat.S_ISDIR(info.st_mode):
        item.update(kind="Folder", folder=True, count=child_count(path, hidden))
    elif stat.S_ISLNK(info.st_mode):
        item.update(kind="Symbolic link")
    elif stat.S_ISREG(info.st_mode):
        runnable = info.st_mode & 0o111 or path.lower().endswith(".desktop")
        item.update(kind="Executable" if runnable else "File", openable=not runnable, size=info.st_size)
    else:
        item.update(kind="Special file")
    try:
        item["modified"] = datetime.fromtimestamp(info.st_mtime).strftime("%d %b %Y · %H:%M")
    except (ValueError, OverflowError, OSError):
        pass
    return item


def listing(path, hidden, query, page):
    path = directory(path)
    term = query.casefold()
    entries = []
    partial = False
    with os.scandir(path) as children:
        for index, entry in enumerate(children):
            if index >= MAX_ENTRIES:
                partial = True
                break
            if not hidden and entry.name.startswith("."):
                continue
            name = entry.name.casefold()
            if term not in name:
                continue
            try:
                folder = entry.is_dir(follow_symlinks=False)
            except OSError:
                folder = False
            entries.append((not folder, name, entry.name, entry))
    entries.sort()
    count = len(entries)
    page = min(max(0, page), max(0, (count - 1) // PAGE_SIZE))
    start = page * PAGE_SIZE
    items = [describe(row[-1], hidden) for row in entries[start:start + PAGE_SIZE]]
    return dict(path=path, name=os.path.basename(path) or "/", parent=os.path.dirname(path),
                count=count, page=page, partial=partial, items=items)


if __name__ == "__main__":
    if len(sys.argv) == 3 and sys.argv[1] == "--reveal":
        reply = reveal(sys.argv[2])
    else:
        _, path, hidden, query, page = sys.argv
        try:
            reply = listing(path, hidden == "1", query, int(page))
        except (OSError, ValueError) as exc:
            reply = dict(error=getattr(exc, "strerror", None) or "Unable to list this folder.")
    print(json.dumps(reply, ensure_ascii=True))
