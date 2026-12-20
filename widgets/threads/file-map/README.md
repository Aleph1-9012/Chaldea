# File Map

Save all ten files together. Run `qs -p /path/to/file-map/shell.qml` with Quickshell, Qt 6 Quick Controls and Python 3.9 or newer. To embed the map, import the folder and place `Widget {}` in your layout. Set `openingFolder` to a local directory to start elsewhere.

The standalone launcher places the widget at the bottom left of a Wayland desktop with layer-shell support, behind regular application windows. It reserves no workspace. On other Qt platforms it requests a frameless window below applications. Embedding `Widget {}` gives your layout control of placement.

Click empty space on the graph or press Space to show the folder and search controls. Right-click works anywhere on the graph. Press Escape or click empty space again to dismiss them. Ctrl+F opens the search field, Ctrl+L edits the folder path and Ctrl+H toggles hidden entries.

The map starts at your home directory. Press Ctrl+L to type a folder path, then Enter. Relative paths start at home. Select a folder label or its cluster to enter, or select a file to see its path, size and modification date.

**Open ↗** shows an ordinary file in its containing folder. The widget uses `gdbus` and the desktop’s `FileManager1.ShowItems` service to select the file. If that service is unavailable, `xdg-open` opens the folder without selecting the file. The ↗ control in the navigation tools opens the current directory. Executables, desktop launchers, symbolic links and special files are inspection only.

- Drag freely or use the arrow keys to rotate. Shift-drag to pan, scroll or use + and − to zoom, and press 0 to fit.
- Use the back and up arrows in the controls to navigate. Escape dismisses the controls or file details first. Page Up and Page Down switch pages of seven entries, with folders first.
- Ctrl+F filters names in the current folder. Use the dots to include hidden entries and F5 to read changes.

The helper reads directory names and metadata on demand. It inspects at most 20,000 entries per directory and counts children of visible folders up to 1,000. A plus sign indicates a capped count. No file contents, indexes or browsing history are saved. Thread connections are a visual arrangement of the entries in view.

The web preview uses built-in examples and cannot read your desktop files. Its appearance settings carry into the generated widget.
