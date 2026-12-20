# SPDX-License-Identifier: 0BSD
"""Bounded filename search. Only examine local directory entries and metadata."""
from collections import deque
from datetime import datetime
import json
import os
import stat
import sys
import time

MAX_HITS = 500
MAX_ENTRIES = 50000
MAX_SECONDS = 3


def match(entry):
    info = entry.stat(follow_symlinks=False)
    folder = stat.S_ISDIR(info.st_mode)
    regular = stat.S_ISREG(info.st_mode)
    runnable = info.st_mode & 0o111 or entry.name.lower().endswith(".desktop")
    kind = "Folder" if folder else "File" if regular else "Link or special file"
    row = dict(name=entry.name, path=entry.path, folder=False, kind=kind,
               openable=folder or (regular and not runnable))
    if regular:
        row["size"] = info.st_size
    try:
        row["modified"] = datetime.fromtimestamp(info.st_mtime).strftime("%d %b %Y · %H:%M")
    except (ValueError, OverflowError, OSError):
        pass
    return row


def search(path, query, hidden):
    root = os.path.expanduser(path or "~")
    if not os.path.isabs(root):
        root = os.path.join(os.path.expanduser("~"), root)
    root = os.path.abspath(root)
    device = os.stat(root).st_dev
    needle = query.strip().casefold()
    queue = deque([root])
    groups = []
    hits = visited = 0
    partial = False
    deadline = time.monotonic() + MAX_SECONDS

    while queue:
        directory = queue.popleft()
        matches = []
        try:
            with os.scandir(directory) as entries:
                for entry in entries:
                    if visited >= MAX_ENTRIES or hits >= MAX_HITS or time.monotonic() >= deadline:
                        partial = True
                        queue.clear()
                        break
                    visited += 1
                    if not hidden and entry.name.startswith("."):
                        continue
                    try:
                        folder = entry.is_dir(follow_symlinks=False)
                        if not needle:
                            if folder:
                                groups.append(dict(name=entry.name, path=entry.path, folder=True, count=-1))
                                hits += 1
                            continue
                        if folder and entry.stat(follow_symlinks=False).st_dev == device:
                            queue.append(entry.path)
                        if needle in entry.name.casefold():
                            matches.append(match(entry))
                            hits += 1
                    except OSError:
                        partial = True
        except OSError:
            if directory == root:
                raise
            partial = True
        if matches:
            label = os.path.relpath(directory, root) if directory != root else os.path.basename(root) or "/"
            matches.sort(key=lambda item: item["name"].casefold())
            groups.append(dict(name=label, path=directory, count=len(matches), folder=True, matches=matches))

    groups.sort(key=lambda item: (-item["count"], item["name"].casefold()))
    if groups and needle:
        groups[0]["accent"] = True
    return dict(path=root, parent=os.path.dirname(root), groups=groups, total=hits, partial=partial)


if __name__ == "__main__":
    _, path, query, hidden = sys.argv
    try:
        result = search(path, query, hidden == "1")
    except (OSError, ValueError) as exc:
        result = dict(error=getattr(exc, "strerror", None) or "Cannot search this location.")
    print(json.dumps(result, ensure_ascii=True))
