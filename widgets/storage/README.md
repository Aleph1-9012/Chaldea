# Storage

[Cache Sweep](cache-sweep/README.md) estimates the space taken up by old build, browser and thumbnail cache files. Select an age and categories to see what a cleanup would affect. Sweep and Undo only change the visualization.

[Snapshot Stack](snapshot-stack/README.md) watches a text file you choose. Browse the last six versions and restore a separate copy without overwriting the source. The plate geometry and pixel numbers are shared between Qt and the browser.

Both use sample data on the website. The native downloads use Python 3 and a bottom-layer launcher on supported Wayland desktops. Save each widget's files in a separate directory.

[Drive storage](drive/README.md) uses a colored dot field to show disk usage and a monochrome timeline for daily readings. Its browser demo and Qt Quick component share the drawing code. The exported Python helper reads mounted filesystems and keeps aggregate history on the user's machine.

## Native verification

Cache Sweep (`ba1b6ee702dd`) and Snapshot Stack (`1ef9adeb0862`) loaded offscreen in Quickshell 0.3.2 with Qt 6.12.1. Both passed Qt lint. Chromium checked their web interactions at 1440 and 390 pixels and compared desktop downloads with the generated files. A temporary cache verified file ages, counts, byte totals, symlink exclusion and sweep reversal. Temporary text files exercised the six-version limit, byte-exact restoration, copy conflicts and Undo after changes or replacement. These checks did not use a live Wayland desktop.

### Drive storage

Revision `c9eb0133e747dad9364f8d24e59e6e709275fb99fffc2f9f2eb89c04ecaab9b1` ran in Quickshell 0.3.2 with Qt 6.12.0, the offscreen platform and isolated XDG directories. The generated component selected and scanned a mounted Linux volume, displayed folder sizes totaling its used space, and responded to chart clicks and keyboard history selection at desktop and compact widths. The browser checks covered a 1280 px and a 390 px viewport and compared all eight downloaded files with the generator at default and customized settings. A temporary database exercised daily updates and 30-day retention. The native check used software rendering.

For revision `cd342ba93636a2d4fb1e727766a6da5c22734f5e37b2a1d157b4f7bfe53a0a9d`, a drag within one day moved the History cursor while keeping that day's reading. Crossing a day boundary updated the reading, and releasing the pointer kept the cursor where it stopped. Chromium and the offscreen Quickshell export both completed those interactions without repainting the dot field. Checks included emulated touch in Chromium and keyboard navigation at 1× and 1.5× scale in Quickshell.

Capacity revision `cb18f9faaa620c03d5f828750290a416e0ba50db89304009066ea6f62955274a` passed hover, pin, keyboard and simulated touch checks in Chromium and offscreen Quickshell. Both showed intermediate shades while moving between folders and kept the dot texture cached through selection changes. The native export also distinguished folders named `Available` and `Other usage` from the corresponding drive totals using an isolated test database.

Rescan revision `a544dd01b96424432554e6dd306789d9f46b4ffa2be28daa451007e18077dd7c` ran in Chromium on both sample drives and in offscreen Quickshell on a mounted boot volume. Frame samples matched the displayed count to the colored area behind the scan line. Both held the total through free space. Native checks covered cancellation, a disconnected drive and switching views mid-reveal. Browser checks included a 280 px widget, touch input and changing the reduced-motion preference during playback.

Capacity revision `42696c1452c6f1971b802f854106eb895572f3dee03d32ff70dc5e57184b2bc5` ran in Chromium and offscreen Quickshell 0.3.2 with software rendering. The generated widget showed folder paths, sizes and drive shares at 550 px and 280 px. Native checks used isolated history data for unscanned drives, long names, labels matching drive totals and a folder narrower than one pixel. They covered hover, pinning, resizing and opening History. Rescan ran only in the browser demo for this revision. All eight browser downloads matched the generated files byte for byte.

History revision `e63e87cd307f6dd88e4b723793a04dfaca88cb68b3b940076a770e9fbe934cc6` passed drag checks in Chromium and offscreen Quickshell with software rendering. The cursor advanced immediately while the used total, six folder readings and change since the first reading eased together. Both previews kept updating through a continuous 30-day scrub. The isolated native fixtures covered one day per 16 ms, a 26-day gap, keyboard navigation and widths of 550 and 280 px. Browser checks covered reversing a scrub, reduced motion, a drive change and matching all eight downloaded files to the generated export.
