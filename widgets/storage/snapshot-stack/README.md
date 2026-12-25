# Snapshot Stack

Save all seven files in one directory. Run `qs -p /path/to/snapshot-stack/shell.qml` with Quickshell, Qt 6 Quick Controls and Python 3.9 or newer with sqlite3. The launcher requests the bottom right of a layer-shell desktop. To embed the component, import its folder and place `Widget {}` in a layout.

## Track a file

Enter the path to a UTF-8 text file up to 512 KiB and choose **Track file**. Right-click or press Ctrl+L to switch files. The first plate is the current file. Each distinct save the widget observes adds a plate, up to six. It checks for changes every two seconds while running, so quick edits can share a snapshot. New readings wait while you inspect a version or have a copy open.

The widget remembers the chosen path and stores full versions locally in `$XDG_STATE_HOME/chaldea/snapshot-stack/history.sqlite3` (normally under `~/.local/state`). It retains up to six versions per tracked file, even after switching files. Choose files without secrets. To clear all history, stop the widget and remove its dedicated snapshot-stack state directory.

## Compare and restore

- Drag through the stack or use J and K. Click the selected plate or press Enter to inspect it. The plate shows a short excerpt of the first changed lines. The first retained version shows its opening text.
- Drag the large number or select a mark. Hovering a mark previews the change. Escape returns to the stack.
- **Restore a copy** or R writes the full version alongside the source with a `.restored` suffix. An existing file blocks restoration. The source stays untouched.
- Hover over the rear plate to preview its version. Click it or use Space to exchange the plates.
- Use U or **Undo** to remove an unchanged copy created in this session. C keeps the file and dismisses its plate. Modified or replaced copies are kept, and closing the widget leaves the file on disk.

The browser preview uses six example versions and simulates file operations.
