# Search Trails

Save all ten files together and run `qs -p /path/to/search-trails/shell.qml`. The widget needs Quickshell with Qt 6 Quick Controls and Python 3.9 or newer. To embed it, import the directory and instantiate `Widget {}`. Set `openingFolder` to start somewhere other than your home folder.

The standalone launcher places the widget at the bottom center of a Wayland desktop with layer-shell support, behind regular application windows. It reserves no workspace. On other Qt platforms it requests a frameless window below applications. Embedding `Widget {}` gives your layout control of placement.

Click empty space on the graph or press Space to show the folder and search controls. Right-click works anywhere on the graph. Press Escape or click empty space again to dismiss them. Ctrl+F opens the search field, Ctrl+L edits the folder path and Ctrl+H toggles hidden entries.

Pick a folder or press Ctrl+L to choose where to search. Type part of a filename or folder name, then press Enter to view the results. A blank search shows the folders directly under your starting point. A search groups matching names by their containing directory. The number beside each group is its match count. The busiest group is highlighted in amber.

Select a group to follow it, choose a result to see its path and metadata and click Open to launch an ordinary file or directory with `xdg-open`. The center label or back arrow returns to the groups. In an empty folder, click Back below the prompt to return to the previous folder. At the starting folder, Back clears an unsuccessful search. The dots toggle hidden paths. F5 repeats the search. Use the paging arrows to see more entries.

Drag or use the arrow keys to rotate. Shift-drag to pan. Use the wheel or plus and minus keys to zoom, and 0 to fit.

Searches are case-insensitive and run locally on demand. The helper reads names and metadata, skips inaccessible subfolders and avoids following directory symlinks or descending onto other filesystems. It stops at 500 matches, 50,000 entries or approximately three seconds. A plus after the count indicates partial results. Choose a smaller starting folder to narrow the search.

The widget stores no search history or index on disk. The browser preview uses example questions to demonstrate the graph without accessing your computer.
