// SPDX-License-Identifier: 0BSD
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell.Io

Item {
    id: audio
    required property bool active
    property var streams: []
    property var outputs: []
    property string error: ""
    property var queue: []
    property bool connected: false
    readonly property bool busy: worker.busy

    function refresh(): void {
        if (!active || busy || queue.length) return;
        worker.request([]);
    }
    function change(action: string, source: string, value: string): void {
        const index = streams.findIndex(stream => stream.id === source);
        if (index < 0) return;
        const next = streams.slice();
        const edited = Object.assign({}, next[index]);
        if (action === "route") edited.output = value;
        else if (action === "mute") edited.muted = value === "1";
        else if (action === "volume") edited.volume = Number(value);
        next[index] = edited;
        streams = next;
        // Coalesce slider samples while a command is in flight. Commands for
        // other streams and destination or mute changes keep their order.
        const last = queue[queue.length - 1];
        if (last && last[0] === action && last[1] === source) queue.pop();
        queue.push([action, source, value]);
        dispatch();
    }
    function dispatch(): void {
        if (!busy && queue.length) worker.request(queue.shift());
    }

    ThreadWorker {
        id: worker
        script: "audio.py"
        onReady: result => {
            audio.error = "";
            audio.connected = true;
            if (!audio.queue.length) {
                audio.outputs = result.outputs;
                audio.streams = result.streams;
            }
            Qt.callLater(audio.dispatch);
        }
        onFailed: reason => {
            audio.error = reason;
            audio.connected = false;
            audio.queue = [];
            audio.streams = [];
            audio.outputs = [];
        }
    }
    Process {
        id: events
        command: ["env", "LC_ALL=C", "pactl", "subscribe"]
        stdout: SplitParser {
            onRead: line => {
                if (line.includes(" on sink") || line.includes(" on server")) changed.restart();
            }
        }
        onExited: if (audio.active) changed.restart()
    }
    Timer { id: changed; interval: 110; onTriggered: audio.refresh() }
    Timer {
        interval: 3000; repeat: true
        running: audio.active && !events.running
        onTriggered: {
            audio.refresh();
            if (audio.connected) events.running = true;
        }
    }
    onActiveChanged: {
        if (active) { refresh(); if (connected) events.running = true; }
        else events.running = false;
    }
    onConnectedChanged: events.running = connected && active
    Component.onCompleted: refresh()
}
