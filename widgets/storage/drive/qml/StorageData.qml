// SPDX-License-Identifier: 0BSD
import QtQuick
import Quickshell.Io

Item {
    id: store
    visible: false
    property bool active: true
    property string mount: ""
    property var drives: []
    property var reading: null
    property string error: ""
    property bool busy: false
    property bool scanning: false
    property bool superseded: false
    signal scanCompleted()
    readonly property string helper: decodeURIComponent(Qt.resolvedUrl("storage.py").toString().slice(7))

    function refresh(scan: bool): void {
        if (busy) return;
        busy = true;
        scanning = scan;
        superseded = false;
        worker.command = ["python3", helper, scan ? "scan" : "read", mount];
        worker.running = true;
        // A missing interpreter can fail to start without emitting exited.
        startGuard.restart();
    }

    function selectMount(path: string): void {
        if (mount === path) return;
        mount = path;
        reading = null;
        error = "";
        if (busy) cancel();
        else refresh(false);
    }

    function cancel(): void {
        if (!busy) return;
        superseded = true;
        worker.running = false;
    }

    function finish(code: int): void {
        if (!busy) return;
        startGuard.stop();
        const wasScan = scanning;
        busy = false;
        scanning = false;
        if (superseded) {
            Qt.callLater(() => store.refresh(false));
            return;
        }
        try {
            if (code !== 0) throw new Error("Could not read storage. Check Python 3 and the exported files.");
            const reply = JSON.parse(output.text);
            if (Array.isArray(reply.drives)) drives = reply.drives;
            if (reply.error) throw new Error(reply.error);
            if (!reply.path || !Number.isFinite(reply.total) || !Array.isArray(reply.history))
                throw new Error("Invalid storage reading.");
            mount = reply.path;
            reading = reply;
            error = "";
            if (wasScan) scanCompleted();
        } catch (cause) {
            reading = null;
            error = String(cause.message || cause);
        }
    }

    Process {
        id: worker
        stdout: StdioCollector { id: output }
        onExited: (exitCode, exitStatus) => store.finish(exitCode)
    }
    Timer {
        id: startGuard
        interval: 1000
        onTriggered: if (store.busy && !worker.running) store.finish(-1)
    }
    Timer {
        interval: 60000
        running: store.active
        repeat: true
        onTriggered: store.refresh(false)
    }
    Component.onCompleted: refresh(false)
}
