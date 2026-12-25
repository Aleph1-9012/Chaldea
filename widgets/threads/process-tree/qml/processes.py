#!/usr/bin/env python3
# SPDX-License-Identifier: 0BSD

import fcntl
import json
import os
import signal
import stat
import sys
import tempfile
import time
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path

PROC = Path("/proc")
MAX_PROCESSES = 3072
MAX_GROUPS = 5
MAX_WORKERS = 12
MAX_PAUSED = 64
# Executable basenames, not argv or the mutable process name.
APPS = {
    "firefox": "Firefox", "firefox-bin": "Firefox",
    "chromium": "Chromium", "chrome": "Chrome", "brave": "Brave",
    "blender": "Blender", "gimp": "GIMP", "gimp-3.0": "GIMP",
    "krita": "Krita", "inkscape": "Inkscape", "kdenlive": "Kdenlive",
    "darktable": "Darktable", "audacity": "Audacity", "vlc": "VLC",
    "obs": "OBS Studio",
}
PROTECTED = {
    "systemd", "init", "dbus-daemon", "dbus-broker", "dbus-broker-launch",
    "gnome-shell", "gnome-session", "gnome-session-binary", "plasmashell",
    "hyprland", "sway", "niri", "kwin_wayland", "kwin_x11", "weston",
    "xorg", "xwayland", "quickshell", "qs", "login", "sshd", "xdg-desktop-portal",
    "bash", "zsh", "fish", "sh", "dash", "tmux", "screen", "pipewire",
    "pipewire-pulse", "wireplumber", "sudo", "doas", "python3",
}
PIDFD = hasattr(os, "pidfd_open") and hasattr(signal, "pidfd_send_signal")


@dataclass(frozen=True)
class Process:
    pid: int
    parent: int
    start: int
    ticks: int
    state: str
    name: str
    tty: int

    @property
    def key(self):
        return f"{self.pid}:{self.start}"


class PausedProcesses:
    def __init__(self, folder, boot):
        self.folder = folder
        self.boot = boot
        self.path = folder / "paused.json"
        self.entries = {}

        try:
            fd = os.open(self.path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
            with os.fdopen(fd) as stream:
                stored = json.loads(stream.read(16384))
                if stored.get("boot") == boot:
                    entries = stored["processes"]
                    if isinstance(entries, dict) and len(entries) <= MAX_PAUSED:
                        self.entries = {key: item for key, item in entries.items()
                                        if isinstance(item, dict) and isinstance(item.get("binary"), list)
                                        and isinstance(item.get("time"), (int, float))}
        except (FileNotFoundError, ValueError, AttributeError, KeyError):
            pass

    def write(self):
        with tempfile.NamedTemporaryFile(mode="w", dir=self.folder, delete=False) as stream:
            staged = Path(stream.name)
            try:
                json.dump({"boot": self.boot, "processes": self.entries}, stream)
                stream.flush()
                os.fsync(stream.fileno())
                os.replace(staged, self.path)
            finally:
                staged.unlink(missing_ok=True)


def private_directory(folder, uid):
    entry = folder.lstat()
    return stat.S_ISDIR(entry.st_mode) and entry.st_uid == uid and not entry.st_mode & 0o077


@contextmanager
def pause_records(proc, uid):
    runtime = os.environ.get("XDG_RUNTIME_DIR")
    lock = None
    records = None

    if runtime and uid != 0:
        try:
            base = Path(runtime)
            if not base.is_absolute() or not private_directory(base, uid):
                raise PermissionError

            folder = base / "chaldea-process-tree"
            folder.mkdir(mode=0o700, exist_ok=True)
            if not private_directory(folder, uid):
                raise PermissionError

            lock = os.open(folder / "lock", os.O_CREAT | os.O_NOFOLLOW | os.O_RDWR, 0o600)
            fcntl.flock(lock, fcntl.LOCK_EX)
            boot = (proc / "sys/kernel/random/boot_id").read_text().strip()
            records = PausedProcesses(folder, boot)
        except OSError:
            pass

    try:
        yield records
    finally:
        if lock is not None:
            os.close(lock)


def read_process(proc, pid):
    stat = (proc / str(pid) / "stat").read_text(errors="replace")
    left, right = stat.index("("), stat.rindex(")")
    fields = stat[right + 2:].split()
    return Process(pid, int(fields[1]), int(fields[19]),
                   int(fields[11]) + int(fields[12]), fields[0],
                   stat[left + 1:right], int(fields[4]))


def same_owner(directory, uid):
    if directory.stat().st_uid != uid:
        return False
    with (directory / "status").open() as status:
        for line in status:
            if line.startswith("Uid:"):
                return line.split()[1:] == [str(uid)] * 4
    return False


def scan(proc, uid):
    processes = {}
    with os.scandir(proc) as entries:
        for entry in entries:
            if not entry.name.isascii() or not entry.name.isdecimal():
                continue
            if len(processes) >= MAX_PROCESSES:
                break
            try:
                if entry.stat(follow_symlinks=False).st_uid != uid:
                    continue
                process = read_process(proc, int(entry.name))
                if process.pid > 1 and process.state not in ("Z", "X"):
                    processes[process.pid] = process
            except (OSError, ValueError, IndexError):
                continue
    return processes


def executable(directory):
    return Path(os.readlink(directory / "exe")).name


def executable_identity(directory):
    entry = directory / "exe"
    name = Path(os.readlink(entry)).name
    binary = entry.stat()
    return [name, binary.st_dev, binary.st_ino]


def widget_ancestors(proc):
    ancestors = set()
    current = os.getpid()

    while current > 1 and current not in ancestors:
        ancestors.add(current)
        try:
            current = read_process(proc, current).parent
        except (OSError, ValueError, IndexError):
            break

    return ancestors


def desktop_app(directory):
    # systemd application scopes also expose apps outside the control allowlist.
    with (directory / "cgroup").open() as cgroup:
        return any(part.startswith("app-") and part.endswith(".scope")
                   for line in cgroup for part in line.strip().split("/"))


def information(proc, processes, uid, protected):
    result = {}
    for pid, process in processes.items():
        if pid in protected:
            continue
        directory = proc / str(pid)
        try:
            exe = executable(directory)
            if exe.lower() in PROTECTED or not same_owner(directory, uid):
                continue
            result[pid] = (exe, exe in APPS or desktop_app(directory))
        except (OSError, ValueError):
            continue
    return result


def clean_label(name):
    return "".join(char for char in name if char.isprintable())[:32] or "Process"


def eligible(process, exe, uid, protected):
    return (PIDFD and uid != 0 and process.pid not in protected
            and not process.tty and exe in APPS
            and process.state in ("R", "S", "I", "T"))


def sample(proc, uid, protected, records=None):
    first = scan(proc, uid)
    before = time.monotonic()
    time.sleep(0.18)
    current = scan(proc, uid)
    elapsed = max(0.05, time.monotonic() - before)
    clock = os.sysconf("SC_CLK_TCK") * elapsed
    info = information(proc, current, uid, protected)
    groups = {}

    def usage(process):
        previous = first.get(process.pid)
        if previous is None or previous.start != process.start:
            return 0.0
        return round(max(0, process.ticks - previous.ticks) * 100 / clock, 1)

    # Follow actual parent links and prefer the outer application. Processes
    # started by an app remain visible, but only recognized app binaries can stop.
    for pid, process in current.items():
        if pid in protected or pid not in info:
            continue
        app = None
        parents = set()
        ancestor = process

        while ancestor is not None and ancestor.pid not in parents and ancestor.pid not in protected:
            parents.add(ancestor.pid)
            if info.get(ancestor.pid, ("", False))[1]:
                app = ancestor
            ancestor = current.get(ancestor.parent)

        if app is None:
            continue
        groups.setdefault(app.pid, []).append(process)

    result = []
    for pid, members in groups.items():
        app = current[pid]
        exe, _ = info[pid]
        members.sort(key=lambda process: (process.pid != pid, process.start, process.pid))
        workers = []

        for member in members[:MAX_WORKERS]:
            member_exe, _ = info[member.pid]
            workers.append({
                "key": member.key,
                "name": clean_label(member.name),
                "cpu": usage(member),
                "paused": member.state == "T",
                "canPause": records is not None and eligible(member, member_exe, uid, protected),
            })

        result.append((exe in APPS, {
            "key": app.key, "name": APPS.get(exe, clean_label(app.name)),
            "cpu": round(sum(usage(member) for member in members), 1),
            "workers": workers,
            "omitted": max(0, len(members) - len(workers)),
        }))

    # Keep branch identities stable while percentages fluctuate.
    result.sort(key=lambda entry: (not entry[0], entry[1]["name"].casefold(), entry[1]["key"]))

    return {"groups": [group for _, group in result[:MAX_GROUPS]],
            "held": retained_processes(proc, uid, records)}


def process_id(key):
    pid_text, start_text = key.split(":")
    return int(pid_text), int(start_text)


def retained_processes(proc, uid, records):
    if records is None:
        return []

    expired = []
    stopped = []

    for key, entry in records.entries.items():
        try:
            pid, start = process_id(key)
            process = read_process(proc, pid)
            directory = proc / str(pid)
            if (process.start != start or process.state in ("Z", "X") or not same_owner(directory, uid)
                    or executable_identity(directory) != entry["binary"]):
                expired.append(key)
            elif process.state == "T":
                stopped.append(key)
            elif time.monotonic() - entry["time"] > 3:
                expired.append(key)
        except (FileNotFoundError, ValueError, KeyError, IndexError, TypeError):
            expired.append(key)
        except OSError:
            continue

    if expired:
        for key in expired:
            del records.entries[key]
        records.write()

    return stopped


def change_process(proc, uid, protected, records, key, command):
    pid, start = process_id(key)

    if uid == 0 or pid <= 1 or pid in protected or not PIDFD:
        return False

    # The descriptor pins the target task. Verify ownership and identity while
    # holding it, then signal through the descriptor to survive PID recycling.
    try:
        fd = os.pidfd_open(pid)
    except OSError:
        return False

    try:
        directory = proc / str(pid)
        process = read_process(proc, pid)
        if process.start != start or not same_owner(directory, uid):
            return False

        identity = executable_identity(directory)
        exe = identity[0]
        resume = command == "resume"
        if not eligible(process, exe, uid, protected) or (process.state == "T") != resume:
            return False

        if resume and records.entries.get(key, {}).get("binary") != identity:
            return False
        if not resume and len(records.entries) >= MAX_PAUSED:
            return False

        # Record the pending stop before sending so a terminating widget cannot
        # strand a worker. A failed stop clears the record while the lock is held.
        if not resume:
            records.entries[key] = {"binary": identity, "time": time.monotonic()}
            records.write()

        changed = False
        try:
            current = read_process(proc, pid)
            if (current.start != start or (current.state == "T") != resume
                    or not eligible(current, exe, uid, protected)
                    or not same_owner(directory, uid) or executable_identity(directory) != identity):
                return False

            signal.pidfd_send_signal(fd, signal.SIGCONT if resume else signal.SIGSTOP)
            changed = True
        finally:
            if (resume and changed) or (not resume and not changed):
                del records.entries[key]
                records.write()

        return True
    except (OSError, ValueError, IndexError):
        return False
    finally:
        os.close(fd)


def main(args):
    uid = os.getuid()
    protected = widget_ancestors(PROC)
    with pause_records(PROC, uid) as records:
        if args == ["sample"]:
            return sample(PROC, uid, protected, records)

        if records is None:
            return {"error": "Process controls need a private XDG runtime directory."}

        if args == ["resume-held"]:
            command = "resume"
            keys = retained_processes(PROC, uid, records)
        elif 2 <= len(args) <= MAX_WORKERS + 1 and args[0] in ("pause", "resume"):
            command = args[0]
            keys = list(dict.fromkeys(args[1:]))
        else:
            return {"error": "Invalid process action."}

        changed = [key for key in keys if change_process(PROC, uid, protected, records, key, command)]
        if not changed:
            return {"error": "These processes can no longer be changed."}

        return {"changed": changed, "partial": len(changed) != len(keys)}


if __name__ == "__main__":
    try:
        result = main(sys.argv[1:])
    except (OSError, ValueError):
        result = {"error": "Local process data is unavailable."}

    print(json.dumps(result))
