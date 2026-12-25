# SPDX-License-Identifier: 0BSD
"""Read logical byte and file counts by modification age for recognized caches."""

import json
import os
import stat
import time


DAY_NS = 86_400_000_000_000
OLDEST = 90
MAX_ENTRIES = 120_000
MAX_DEPTH = 32
MAX_SECONDS = 4
DIRECTORY = os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW | os.O_CLOEXEC

CATEGORIES = (
    frozenset({"ccache", "sccache", "go-build", "gradle", "bazel", "pip", "uv", "npm", "pnpm", "yarn"}),
    frozenset({"chromium", "google-chrome", "google-chrome-beta", "google-chrome-unstable", "mozilla",
               "firefox", "bravesoftware", "microsoft-edge", "opera", "vivaldi", "librewolf", "waterfox", "zen"}),
    frozenset({"thumbnails"}),
)


def open_directory(path):
    fd = os.open("/", DIRECTORY)
    try:
        for component in os.path.normpath(path).split("/"):
            if component:
                next_fd = os.open(component, DIRECTORY, dir_fd=fd)
                os.close(fd)
                fd = next_fd
        return fd
    except OSError:
        os.close(fd)
        raise


def scan_cache(path, now_ns):
    groups = [{"bytes": [0] * (OLDEST + 1), "files": [0] * (OLDEST + 1), "directory": ""} for _ in CATEGORIES]
    directories = [[] for _ in CATEGORIES]
    display = "~/.cache" if path == os.path.expanduser("~/.cache") else path
    reply = {"path": display, "groups": groups, "partial": False}
    deadline = time.monotonic() + MAX_SECONDS
    visited = 0

    def within_budget():
        nonlocal visited
        if visited >= MAX_ENTRIES or time.monotonic() >= deadline:
            reply["partial"] = True
            return False

        visited += 1
        return True

    def scan_directory(fd, group, depth):
        try:
            with os.scandir(fd) as entries:
                for entry in entries:
                    if not within_budget():
                        return

                    try:
                        if entry.is_dir(follow_symlinks=False):
                            if depth >= MAX_DEPTH:
                                reply["partial"] = True
                                continue

                            child = os.open(entry.name, DIRECTORY, dir_fd=fd)
                            try:
                                scan_directory(child, group, depth + 1)
                            finally:
                                os.close(child)
                        elif entry.is_file(follow_symlinks=False):
                            info = entry.stat(follow_symlinks=False)
                            if stat.S_ISREG(info.st_mode):
                                day = max(0, min(OLDEST, (now_ns - info.st_mtime_ns - 1) // DAY_NS))
                                group["bytes"][day] += info.st_size
                                group["files"][day] += 1
                    except FileNotFoundError:
                        continue
                    except OSError:
                        reply["partial"] = True
        except OSError:
            reply["partial"] = True

    fd = open_directory(path)
    try:
        if os.path.normpath(path) == "/":
            raise ValueError("Choose a cache directory below the filesystem root.")

        with os.scandir(fd) as entries:
            for entry in entries:
                if not within_budget():
                    break

                group = next((i for i, names in enumerate(CATEGORIES) if entry.name.lower() in names), None)
                if group is None:
                    continue

                try:
                    if not entry.is_dir(follow_symlinks=False):
                        continue

                    child = os.open(entry.name, DIRECTORY, dir_fd=fd)
                    directories[group].append(entry.name)
                    try:
                        scan_directory(child, groups[group], 1)
                    finally:
                        os.close(child)
                except FileNotFoundError:
                    continue
                except OSError:
                    reply["partial"] = True
    finally:
        os.close(fd)

    for group, names in zip(groups, directories):
        if len(names) == 1:
            group["directory"] = names[0]

    return reply


def main():
    configured = os.environ.get("XDG_CACHE_HOME", "")
    path = os.path.normpath(configured) if os.path.isabs(configured) else os.path.expanduser("~/.cache")
    try:
        reply = scan_cache(path, time.time_ns())
    except FileNotFoundError:
        reply = {"error": "Cache folder unavailable"}
    except (OSError, ValueError):
        reply = {"error": "Could not open the cache folder"}

    print(json.dumps(reply, separators=(",", ":")))


if __name__ == "__main__":
    main()
