# Threads

Open [Threads in the library](https://chaldea.vercel.app/?page=library&family=Threads) to try and download the widgets. Each download includes a native export, a launcher, usage instructions and the 0BSD license. Keep each download in a separate directory.

- [File Map](file-map/README.md) opens the home directory, maps real entries and lets you navigate, filter names and inspect files.
- [Search Trails](search-trails/README.md) searches local filenames and folder names and groups results by location.
- [Audio Routing](audio-routing/README.md) controls the output, volume and mute state of individual playback streams through a PulseAudio-compatible server.
- [Workspace Orbit](workspace-orbit/README.md) displays windows on Hyprland workspaces 1–4. Drag a window to move it and use Undo to move it back.
- [Process Tree](process-tree/README.md) groups Linux desktop apps and their child processes. Select a branch to inspect CPU usage or pause supported workers.
- [Review Map](review-map/README.md) turns a diff into a map of changed files. Check a file, flag it with a reason, undo a decision or copy a review report. The desktop version can read staged or unstaged changes from a local repository.
- [Sumi Koi](sumi-koi/README.md) keeps three temporary text clips. Pull a fish to copy a clip, dangle it within paw's reach, or throw the yarn.

The widgets open without a title bar or header. File Map and Search Trails show their controls when you click empty space in the graph. Audio Routing keeps the selected route, waveform and mute control below the cables.

The browser previews use examples for desktop services. Review Map also accepts text or a diff file you choose, and Sumi Koi accepts text clips. These previews keep user input in memory until you leave the preview. Visual settings from the customizer apply to both versions.

File Map, Search Trails and Audio Routing grew out of the second and fourth clips in [the motion reference](https://x.com/jaydbuild/status/2130347723991998523). All three previews have a black background. File Map and Search Trails share their field texture, layout and preview settings code. Each keeps its own graph geometry and transitions.

## Native files

File Map, Search Trails and Audio Routing include the same launcher, button and asynchronous process wrapper from `_shared/qml/`. File Map and Search Trails share field interactions and drawing functions. File Map carries a local panel override so its Open action reveals the file in the desktop file manager. Search Trails keeps the original Open action. Each widget owns its template, desktop data source and README. The browser and native variants keep separate rendering adapters.

The Wayland launcher requests the [bottom layer](https://quickshell.org/docs/v0.3.0/types/Quickshell.Wayland/WlrLayershell/) with on-demand keyboard focus and zero exclusive zone. File Map sits on the left, Search Trails in the center and Audio Routing on the right. Other Qt platforms use frameless tool windows that request a position below normal windows.

## Verification

Sumi Koi (`f5ed81659390`) and Review Map (`6cee72fca199`) passed Qt lint and loaded offscreen in Quickshell 0.3.2 with Qt 6.12.1 in private XDG directories. Isolated checks covered clip editing, catches, review decisions and reading changes from a temporary Git repository. Chromium tested both previews at 1440 px and with touch emulation at 390 px. All 20 default downloads matched the generated exports byte for byte. These checks did not cover live Wayland placement or physical input devices.

Workspace Orbit (`585af8c89769`) and Process Tree (`2fc1784a7b9f`) loaded offscreen in Quickshell 0.3.2 with Qt 6.12.1. Both passed Qt lint. Chromium checked the web interactions at 1440 and 390 pixels and compared desktop downloads with the generated files. Private Hyprland socket fixtures exercised focus, moves, undo and closed windows in both legacy and Lua modes. Process Tree tests used synthetic process records and simulated signals, including a restart with paused workers. These checks did not move live windows, signal desktop apps or verify live compositor placement.

### File Map, Search Trails and Audio Routing

Generated with the shared Chaldea generator. All three launchers loaded on Quickshell 0.3.2 with Qt 6.12.1 offscreen and software rendering in private XDG directories. Qt 6 qmllint passed. Chromium checked the desktop and 390 px layouts and compared every default download with the exported files.

| Widget | Verified revision | Isolated checks |
| --- | --- | --- |
| File Map | `e30e2a3280e148c17d77c7b63daacf302931eeac0cccadafa83c06b3ee5f6cf5` | Header-free launch, full-size graph, controls on demand, navigation, rotation, file details, symbolic links, hidden names, filtering, paging, invalid path recovery, narrow width and file reveal |
| Search Trails | `4df5e40fcd256b4e9b825b7454323a1cb6a962bcd0d21d34597188f43196b671` | Header-free launch, recursive name search, grouped results, hidden paths, changing scope, empty results, file details and keyboard navigation |
| Audio Routing | `7bc9f6998894f19631a8cc26b9494d197d7df39683ebb2ab8fdea80b3edd8846` | Four playback streams, three virtual sinks in a private PipeWire Pulse session, output hotplug, external volume and mute changes, cable drag, disconnected startup and narrow width |

An isolated Wayland protocol fixture recorded all three launchers requesting the bottom layer, expected anchors, on-demand keyboard focus and no reserved workspace. Actual stacking on a live compositor was not tested. File Map’s Open button was tested with a private D-Bus service and a temporary file with spaces, punctuation and accented characters. It requested selection via [ShowItems](https://www.freedesktop.org/wiki/Specifications/file-manager-interface/) and passed only the containing directory to a test opener if the service was missing or returned an error. The desktop tests loaded real home-directory metadata, playback streams and outputs. File-manager selection was not visually inspected in the live session. Dragging from a thread, its endpoints and the app label was verified with virtual outputs in a private PipeWire session. The checks also covered shared outputs, releasing away from a target and pressing Escape to cancel.
