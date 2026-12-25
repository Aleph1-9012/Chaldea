# Cache Sweep

Cache sweep shows file ages and sizes for Builds, Browser, and Thumbnails. The readout counts files and adds their logical sizes for the included categories at the selected cutoff. The browser uses sample data. The Quickshell widget reads local filesystem metadata.

Drag the amber line or focus the chart and press the arrow keys to change the cutoff. The 90, 60, 30, and 1 day shortcuts jump to those ages. Toggle a category to remove or restore its wave. Hover over a wave or focus its category button to identify its folder.

Choose **Preview sweep** to simulate lifting the selected files. **Undo** brings back the pixels. Both actions are visual and can reverse an animation in progress. Chaldea's Style settings tune pixel size, dither, ridge height, and the cutoff line color. Motion settings control the sweep and category transitions. The widget follows the system's reduced-motion preference.

## Run in Quickshell

Keep the exported files together. On Linux with Quickshell and Python 3 installed, run `quickshell -p /path/to/export/shell.qml` or embed `Widget` in an existing Quickshell configuration.

The helper asynchronously scans recognized build and package, browser, and thumbnail folders in `$XDG_CACHE_HOME` or `~/.cache`. It uses file modification times and counts regular files and their logical bytes. Logical bytes can differ from the disk blocks a filesystem would free. The helper skips symbolic links and unrelated cache directories. It bounds work by directory depth, elapsed time, and entries visited. The footer marks partial results. The widget refreshes once a minute while visible and idle. Sweep and Undo only animate the current reading.
