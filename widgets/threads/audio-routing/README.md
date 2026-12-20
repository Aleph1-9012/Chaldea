# Audio Routing

Save all nine files together. Launch `qs -p /path/to/audio-routing/shell.qml` or import the directory and place `Widget {}` in your Quickshell layout. The widget needs Qt 6 Quick Controls, Python 3.9 or newer and a JSON-capable `pactl` on your PATH. Use PipeWire with its PulseAudio compatibility server (`pipewire-pulse`) or PulseAudio.

The standalone launcher places the widget at the bottom right of a Wayland desktop with layer-shell support, behind regular application windows. It reserves no workspace. On other Qt platforms it requests a frameless window below applications. Embedding `Widget {}` gives your layout control of placement.

Start playback in an app. Drag its name, the thread itself, or its connected end to another output. If several apps share an output, select the app first to pick up its thread at that end. Release away from a target or press Escape to cancel. You can also click a stream on the left and then an output on the right. Hover on either side to trace the route. Press F5 while the widget has focus to refresh the streams and outputs.

Drag the waveform or use the focused slider’s arrow keys for 0–100% volume. The speaker toggles mute for just that stream. The animation reflects the stream’s volume setting. The widget never records audio or reads microphone input.

Changes apply immediately to the running audio session. The default device and system volume stay unchanged. Each playback stream appears separately. Apps using native PipeWire or direct ALSA paths outside the PulseAudio server may be absent. The widget does not save routing rules.

The website shows a simulated session. Thread density, signal speed and stardust are included in the generated export.
