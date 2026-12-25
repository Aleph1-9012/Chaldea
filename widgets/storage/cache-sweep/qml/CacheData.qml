// SPDX-License-Identifier: 0BSD
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell.Io

Item {
    id: store
    visible: false
    property bool active: true
    property bool busy: false
    property var reading: null
    property string error: ""
    readonly property string helper: decodeURIComponent(Qt.resolvedUrl("cache.py").toString().slice(7))

    function refresh(): void {
        if (busy || !active) return;

        busy = true;
        worker.running = true;
        startGuard.restart();
        scanGuard.restart();
    }

    function finish(code: int): void {
        if (!busy) return;

        startGuard.stop();
        scanGuard.stop();
        busy = false;

        try {
            if (code !== 0) throw new Error("Could not read cache files");

            const reply = JSON.parse(output.text);

            if (reply.error) throw new Error(reply.error);
            if (!reply.path || !Array.isArray(reply.groups) || reply.groups.length !== 3
                || !reply.groups.every(group => validBuckets(group.bytes) && validBuckets(group.files))) {
                throw new Error("Invalid cache reading");
            }

            reading = reply;
            error = "";
        } catch (cause) {
            error = String(cause.message || cause);
        }
    }

    function validBuckets(buckets: var): bool {
        return Array.isArray(buckets) && buckets.length === 91
            && buckets.every(value => Number.isFinite(value) && value >= 0);
    }

    Process {
        id: worker
        command: ["python3", "-I", store.helper]
        stdout: StdioCollector { id: output }
        onExited: code => store.finish(code)
    }

    Timer {
        id: startGuard
        interval: 1000
        onTriggered: if (store.busy && !worker.running) store.finish(-1)
    }

    Timer {
        id: scanGuard
        interval: 10000
        onTriggered: {
            worker.running = false;
            store.finish(-1);
        }
    }

    Timer {
        interval: 60000
        running: store.active
        repeat: true
        onTriggered: store.refresh()
    }

    Component.onCompleted: refresh()
}
