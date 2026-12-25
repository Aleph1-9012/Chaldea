# Workspace Orbit

Hover or focus a workspace to trace its windows, or hover or focus a window to trace its connection. Select a workspace to switch to it. Select a window in the field or the menu below it to focus that window.

Drag a window to another workspace or select **Move** and activate the destination. Press **Escape** to cancel a drag or leave Move mode. Select **Undo** to reverse the last confirmed move while the window is still at its destination. When a workspace has more than three windows, select it again to cycle through its windows. The menu lists every window in the four workspaces.

The customizer controls the active thread color, background thread brightness on hover, and thread density. Motion settings control how quickly color flows between workspaces, how far threads bend during a drag, how quickly moved windows snap into place, and how fast the threads drift. The preview follows the system's reduced-motion preference.

The browser preview uses built-in windows and workspace names. Window moves and selection last for the current preview session.

## Quickshell

Extract the download into its own directory and run `qs -p ./shell.qml` from that directory. The launcher uses the Wayland bottom layer and reserves no desktop space. It requires Quickshell with the `Quickshell.Hyprland` module and a running Hyprland session. The artwork uses Qt Quick Canvas.

The desktop widget shows regular Hyprland workspaces 1–4 across outputs. It uses the workspace's configured name or output name when available. Higher-numbered, named workspaces with negative IDs, and special workspaces are outside this four-orbit view. Moving a window follows it to the destination workspace. Without a Hyprland session the controls are disabled and the status reports the connection state.

Licensed under 0BSD.
