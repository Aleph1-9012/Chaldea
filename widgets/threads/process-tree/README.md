# Process Tree

Keep all seven exported files in one directory. Run `qs -p /path/to/process-tree/shell.qml` with Quickshell, Qt 6 Quick Controls, and Python 3.9 or newer on Linux. The standalone launcher puts the tree at the bottom of the desktop and reserves no workspace. Import the folder and place `Widget {}` in your layout to position it yourself. Set `reducedMotion: true` when embedding to skip transitions and moving pulses.

Select an application label or its branches to open the group. Hover a worker row to trace its route to the session root. Select a worker or its tip to keep the route highlighted. **Show more** reveals additional rows. The group total includes the application and its readable descendants. CPU usage is sampled locally, with 100% representing one fully occupied logical CPU.

**Pause** acts on a supported process. **Pause group** acts on eligible displayed processes in the group. Only recognized application binaries owned by your account can be paused. Other app-scope processes can be inspected. Signaling requires Linux pidfd support, Python’s pidfd bindings and a private `XDG_RUNTIME_DIR`. The helper checks ownership, start time, executable identity and current state each time you act. **Resume paused processes** remains available after reopening the widget or when a paused app leaves the visible tree. The widget keeps only the identities of processes it has paused in its private runtime directory. Closing the widget leaves those processes paused until you resume them.

Tab through application labels and worker rows to highlight paths with the keyboard. Press Enter or Space to activate a control. Escape closes extra rows, then clears a pinned path or closes the open branch.

The tree shows up to five same-user app groups and twelve processes per group. It reads process names, relationships, state and CPU counters through `/proc`. The widget keeps these samples in memory and does not collect command lines or process history. The web preview uses built-in examples. Appearance and Motion settings carry into the native files.
