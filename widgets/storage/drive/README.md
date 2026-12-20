# Drive storage

Drive storage shows used and available space on a mounted Linux filesystem. Each colored segment is as wide as its share of the drive. The dim dots on the right show available space.

Hover over a segment or tab to a folder to see its path, size and share of the drive below the chart. The colored line follows your selection. Use the folder list to reach segments too small to point at. A trailing slash in the list distinguishes a folder named “Available” or “Other usage” from a drive total.

Click a segment or activate its list entry to pin it. A short mark stays on the pinned segment while you inspect another folder. Move away to return to the pinned details. Activate the same selection again to unpin it, or press Escape to clear the selection.

History shows the last 30 calendar days. Click or drag across the bands to inspect a date, or focus the chart and use the arrow, Home and End keys. Broader, brighter bands indicate more space used. The date tracks your pointer while the total, folder sizes and change since the first reading ease together. Unmeasured days stay blank.

## Run the download

Save every file in the output selector in one directory. The widget needs Quickshell, Qt Quick Controls and Python 3 with the standard sqlite3 module. From that directory run:

```sh
quickshell -p ./shell.qml
```

The launcher opens a resizable window. To embed the widget in another Quickshell layout, keep its files together and instantiate `Widget {}` from that directory. Its implicit size follows the configured width and current view. The Chaldea customizer sets the title, width, opening view and history cursor color.

## Where the numbers come from

The native helper reads the Linux mount table and filesystem block counters. It starts with the local volume containing your home directory and refreshes totals every minute while visible. Capacity is the sum of allocated space and space available to ordinary users. This excludes reserved free blocks. Sizes use decimal units (1 GB = 1,000,000,000 bytes).

**Rescan** measures allocated blocks in readable folders. On your home volume it scans your own home directory. On other volumes it scans from the mount point. It skips child mounts, does not follow symlinks, and counts hard-linked files once. **Cancel** stops the scan. The five largest folders get their own segments. Other usage includes unscanned areas, loose files, filesystem overhead and the remaining folders. The timestamp tells you when folder sizes were measured. Inaccessible entries produce a partial scan. On compressed or copy-on-write filesystems directory allocations can overlap; if their sum exceeds the used counter the widget displays the filesystem total.

When a scan finishes, a line sweeps across the chart. The counter adds the space uncovered in each colored segment and holds the measured total as the line crosses free space. Canceling skips the reveal. With reduced motion enabled, the result appears immediately.

The widget keeps one aggregate reading per local calendar day in `$XDG_STATE_HOME/chaldea/drive-storage/usage.sqlite3` (default `~/.local/state/chaldea/drive-storage/usage.sqlite3`). It retains 30 days, including any gaps while the widget was closed. History groups readings by folder name using the current breakdown. Days with only a total contribute to the remainder. The browser preview uses two sample drives and stores nothing.

The capacity artwork draws on [Keshav Bagaade's storage scanner](https://x.com/kshvbgde/status/2120782192385355974). The history bands draw on [Charles Postiaux's sleep-cycle display](https://x.com/PostiauxCharles/status/2121248954260267411). The implementation and dot rendering in this download are original 0BSD code.
