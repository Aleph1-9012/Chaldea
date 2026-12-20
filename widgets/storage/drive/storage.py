# SPDX-License-Identifier: 0BSD
"""Read local Linux filesystem counters and keep one aggregate reading per day."""

import datetime as dt
import hashlib
import json
import os
import re
import sqlite3
import stat
import sys
from pathlib import Path


def mount_path(field):
    return re.sub(r"\\([0-7]{3})", lambda m: chr(int(m[1], 8)), field)


def mounts():
    drives = {}
    boundaries = set()
    with open("/proc/self/mountinfo", encoding="utf-8", errors="surrogateescape") as table:
        for line in table:
            left, right = line.split(" - ", 1)
            fields = left.split()
            mount = mount_path(fields[4])
            fsroot = mount_path(fields[3])
            fstype, source = right.split()[:2]
            source = mount_path(source)
            boundaries.add(mount)
            drives.pop(mount, None)  # A later overmount hides the earlier entry.
            if mount != "/" and not (source.startswith("/dev/") or fstype == "zfs"):
                continue
            if mount.startswith(("/dev/", "/sys/", "/proc/")) or not os.path.isdir(mount):
                continue
            drives[mount] = (source, fsroot, fields[2], fields[0])
    # A bind of an ordinary subdirectory is another view onto the same storage.
    visible = {}
    for mount in sorted(drives, key=lambda p: (len(p), p)):
        source, fsroot, device, _ = drives[mount]
        redundant = any(
            parent_device == device and source == parent_source
            and os.path.commonpath([mount, parent]) == parent
            and os.path.normpath(os.path.join(base, os.path.relpath(mount, parent))) == fsroot
            for parent, (parent_source, base, parent_device, _) in visible.items()
        )
        if not redundant:
            visible[mount] = drives[mount]
    return visible, boundaries


def volume_key(mount, entry):
    source, fsroot, _, _ = entry
    if source.startswith("/dev/"):
        try:
            for link in Path("/dev/disk/by-uuid").iterdir():
                if os.path.realpath(link) == os.path.realpath(source):
                    source = link.name
                    break
        except OSError:
            pass
    return hashlib.sha256(os.fsencode(f"{source}\0{fsroot}\0{mount}")).hexdigest()


def capacity(path):
    fs = os.statvfs(path)
    used = (fs.f_blocks - fs.f_bfree) * fs.f_frsize
    available = max(0, fs.f_bavail) * fs.f_frsize
    if used < 0 or used + available <= 0:
        raise ValueError("This filesystem has no measurable capacity.")
    return used, used + available


def folder_sizes(scope, boundaries):
    totals = {}
    hard_links = set()
    partial = False

    def skipped(_error):
        nonlocal partial
        partial = True

    # fwalk keeps traversal relative to directory descriptors and skips symlinks.
    # Child mounts (including bind mounts on the same device) are separate scopes.
    device = os.stat(scope).st_dev
    for path, dirs, files, fd in os.fwalk(scope, onerror=skipped):
        if os.fstat(fd).st_dev != device:
            dirs.clear()
            continue
        dirs[:] = [d for d in dirs if os.path.join(path, d) not in boundaries]
        if path == scope:
            continue  # Loose files are included in the filesystem remainder.
        group = os.path.relpath(path, scope).split(os.sep, 1)[0]
        size = os.fstat(fd).st_blocks * 512
        for name in files:
            if os.path.join(path, name) in boundaries:
                continue
            try:
                info = os.stat(name, dir_fd=fd, follow_symlinks=False)
            except OSError as error:
                skipped(error)
                continue
            if info.st_dev != device:
                continue
            if stat.S_ISREG(info.st_mode) and info.st_nlink > 1:
                if info.st_ino in hard_links:
                    continue
                hard_links.add(info.st_ino)
            size += info.st_blocks * 512
        totals[group] = totals.get(group, 0) + size
    largest = sorted(totals.items(), key=lambda item: (-item[1], item[0]))[:5]
    return {name: size for name, size in largest if size}, partial


def read_history(key, now, used, total, breakdown):
    state = Path(os.environ.get("XDG_STATE_HOME") or Path.home() / ".local/state")
    folder = state / "chaldea/drive-storage"
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    db = sqlite3.connect(folder / "usage.sqlite3", timeout=1)
    first = (now.date() - dt.timedelta(days=29)).isoformat()
    try:
        with db:
            db.execute("""CREATE TABLE IF NOT EXISTS daily (
                volume TEXT, day TEXT, used INTEGER, total INTEGER, breakdown TEXT,
                PRIMARY KEY(volume, day))""")
            db.execute("DELETE FROM daily WHERE day < ?", (first,))
            db.execute("""INSERT INTO daily VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(volume, day) DO UPDATE SET used=excluded.used, total=excluded.total,
                breakdown=coalesce(excluded.breakdown, daily.breakdown)""",
                       (key, now.date().isoformat(), used, total,
                        json.dumps(breakdown) if breakdown is not None else None))
            rows = db.execute("""SELECT day, used, total, breakdown FROM daily
                WHERE volume=? AND day BETWEEN ? AND ? ORDER BY day""",
                              (key, first, now.date().isoformat())).fetchall()
        return [(day, used, total, json.loads(data) if data else None)
                for day, used, total, data in rows]
    finally:
        db.close()


def measure(action, requested):
    drives, boundaries = mounts()
    choices = [{"path": p, "label": "System (/)" if p == "/" else p} for p in drives]
    if not drives:
        return {"drives": [], "error": "No mounted local drives."}
    home = os.path.realpath(Path.home())
    home_mount = max((p for p in drives if os.path.commonpath([home, p]) == p),
                     key=len, default="/")
    mount = requested or home_mount
    if mount not in drives:
        return {"drives": choices, "error": "Drive disconnected. Choose a mounted drive."}
    entry = drives[mount]
    home_boundary = max((p for p in boundaries if os.path.commonpath([home, p]) == p), key=len)
    scope = home if mount == home_boundary and os.path.isdir(home) else mount
    key = volume_key(mount, entry)
    breakdown = None
    warning = ""
    if action == "scan":
        os.nice(10)
        groups, partial = folder_sizes(scope, boundaries)
        breakdown = {"groups": groups, "partial": partial, "scope": scope,
                     "time": dt.datetime.now().astimezone().isoformat(timespec="minutes")}
    used, total = capacity(mount)
    if mounts()[0].get(mount) != entry:
        return {"drives": choices, "error": "Drive changed during measurement. Refresh to retry."}
    now = dt.datetime.now().astimezone()
    try:
        rows = read_history(key, now, used, total, breakdown)
    except (OSError, sqlite3.Error, ValueError):
        warning = "Local history unavailable."
        rows = [(now.date().isoformat(), used, total, breakdown)]
    last_scan = next((r[3] for r in reversed(rows) if r[3] and r[3]["scope"] == scope), None)
    named = last_scan["groups"] if last_scan else {}
    if sum(named.values()) > used:
        named = {}
        warning = "Folder allocations exceed used space; showing filesystem totals."
    names = list(named)
    labels = names + (["Other usage"] if names else ["Used"])
    values = list(named.values()) + [used - sum(named.values())]
    history = []
    by_day = {row[0]: row for row in rows}
    for days_ago in reversed(range(30)):
        day = (now.date() - dt.timedelta(days=days_ago)).isoformat()
        row = by_day.get(day)
        point = {"date": day}
        if row:
            _, day_used, day_total, data = row
            group_sizes = data["groups"] if data and data["scope"] == scope else {}
            amounts = [group_sizes.get(name) for name in names]
            classified = sum(size for size in amounts if size is not None)
            if classified > day_used:
                amounts = [None] * len(names)
                classified = 0
            point.update(used=day_used, total=day_total, values=amounts + [day_used - classified])
        history.append(point)
    return dict(drives=choices, path=mount, scope=scope, used=used, total=total,
                labels=labels, values=values, history=history, warning=warning,
                scanned=last_scan["time"] if last_scan else "",
                partial=bool(last_scan and last_scan["partial"]))


if __name__ == "__main__":
    os.umask(0o077)
    try:
        action, mount = sys.argv[1:]
        if action not in ("read", "scan"):
            raise ValueError("Invalid storage request.")
        result = measure(action, mount)
    except (OSError, ValueError, RecursionError) as error:
        result = {"error": f"Storage unavailable: {error}"}
    print(json.dumps(result, allow_nan=False))
