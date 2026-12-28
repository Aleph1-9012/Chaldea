// SPDX-License-Identifier: 0BSD
pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Window
import "Sumi.js" as Sumi
import "InkPath.js" as InkPath

Item {
    id: root
    required property color red
    required property int pawLight
    required property int sleepAfter
    required property bool reducedMotion
    required property var clips
    required property int editing

    property int catches: 0
    property string hint: ""
    property bool readyToCopy: false
    property bool catOnLeft: true
    property var engine: null
    property real lastFrame: 0
    property int frameDelay: 0
    readonly property bool running: visible && width > 0 && height > 0 && engine !== null
        && Window.visibility !== Window.Hidden && Window.visibility !== Window.Minimized
    readonly property string atlas: Qt.resolvedUrl("ink.png").toString()

    signal openClip(int index)
    signal copyClip(int index)
    signal dismissClip()

    function wake(): void {
        frameDelay = 0;
    }

    function showHint(message: string, ready: bool): void {
        expiry.stop();
        hint = message;
        readyToCopy = ready;
    }

    function feedback(message: string): void {
        showHint(message, false);
        expiry.restart();
    }

    function fishAt(x: real, y: real): int {
        return engine ? engine.fishAt(x, y) : -1;
    }

    function bring(index: int): void {
        if (engine) engine.bring(index);
    }

    function celebrate(index: int): void {
        bring(index);
    }

    function toss(): void {
        if (engine) engine.toss();
    }

    function pet(): void {
        if (engine) engine.pet();
    }

    function initialize(): void {
        if (engine || !drawing.isImageLoaded(atlas)) return;

        const host = {
            wake: () => root.wake(),
            hint: (message, ready) => root.showHint(message, !!ready),
            clearHover: () => {
                if (!expiry.running) root.showHint("", false);
            },
            clip: index => root.clips[index],
            editing: () => root.editing,
            open: index => root.openClip(index),
            copy: index => root.copyClip(index),
            close: () => root.dismissClip(),
            scored: count => root.catches = count
        };
        const settings = {
            red: String(root.red),
            pawLight: root.pawLight,
            sleepAfter: root.sleepAfter,
            reducedMotion: root.reducedMotion
        };

        engine = Sumi.create(host, settings, InkPath.Path, atlas);
        engine.resize(width, height);
    }

    onRunningChanged: {
        lastFrame = Date.now();
        if (running) wake();
        else if (engine) engine.cancel();
    }
    onWidthChanged: wake()
    onHeightChanged: wake()
    onClipsChanged: wake()
    onEditingChanged: {
        if (editing >= 0) showHint("", false);
        wake();
    }

    Timer {
        id: expiry
        interval: 1550
        onTriggered: root.showHint("", false)
    }

    FrameAnimation {
        running: root.running && root.frameDelay === 0
        onTriggered: drawing.requestPaint()
    }

    Timer {
        running: root.running && root.frameDelay > 0
        interval: Math.max(1, root.frameDelay)
        repeat: true
        onTriggered: drawing.requestPaint()
    }

    Canvas {
        id: drawing
        anchors.fill: parent
        onAvailableChanged: if (available) loadImage(root.atlas)
        onImageLoaded: root.initialize()
        onPaint: {
            if (!root.running) return;

            const now = Date.now();
            const seconds = (now - root.lastFrame) / 1000;
            root.lastFrame = now;
            const pen = getContext("2d");
            pen.reset();
            root.engine.resize(width, height);
            root.engine.frame(pen, width, height, seconds);
            root.catOnLeft = root.engine.left();
            root.frameDelay = root.engine.delay();
        }
    }

    MouseArea {
        id: pointer
        anchors.fill: parent
        hoverEnabled: true
        enabled: root.running
        cursorShape: {
            if (!root.engine) return Qt.ArrowCursor;
            if (pressed && root.engine.grabbing()) return Qt.ClosedHandCursor;

            return root.engine.playable(mouseX, mouseY) ? Qt.OpenHandCursor : Qt.ArrowCursor;
        }

        onPressed: mouse => {
            root.forceActiveFocus(Qt.MouseFocusReason);
            root.engine.press(mouse.x, mouse.y, Date.now());
            root.wake();
        }
        onPositionChanged: mouse => {
            root.engine.move(mouse.x, mouse.y, Date.now(), !pressed);
            root.wake();
        }
        onReleased: {
            root.engine.release(Date.now());
            root.wake();
        }
        onExited: if (!pressed) root.engine.leave()
        onCanceled: root.engine.cancel()
    }
}
