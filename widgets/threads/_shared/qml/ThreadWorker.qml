// SPDX-License-Identifier: 0BSD
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell.Io

Item {
    id: worker
    visible: false
    required property string script
    property bool busy: false
    property var pending: null
    property bool cancelled: false
    signal ready(var response)
    signal failed(string reason)

    function request(args: var): void {
        pending = args;
        if (busy) {
            cancelled = true;
            process.running = false;
        } else {
            start();
        }
    }
    function start(): void {
        if (!pending || busy) return;
        const helper = decodeURIComponent(Qt.resolvedUrl(script).toString().slice(7));
        process.command = ["python3", "-I", helper, ...pending];
        pending = null;
        busy = true;
        cancelled = false;
        process.running = true;
        guard.restart();
    }
    function finish(code: int): void {
        if (!busy) return;
        guard.stop();
        busy = false;
        if (cancelled) {
            Qt.callLater(start);
            return;
        }
        try {
            if (code !== 0) throw new Error("Check Python 3 and the exported files.");
            const response = JSON.parse(output.text);
            if (response.error) failed(response.error);
            else ready(response);
        } catch (error) {
            failed(error.message);
        }
    }
    Process {
        id: process
        stdout: StdioCollector { id: output }
        onExited: (exitCode, exitStatus) => worker.finish(exitCode)
    }
    Timer {
        id: guard
        interval: 1200
        onTriggered: if (worker.busy && !process.running) worker.finish(-1)
    }
}
