// SPDX-License-Identifier: 0BSD
pragma ComponentBehavior: Bound
import QtQuick
import "ThreadArt.js" as Art

Rectangle {
    id: field
    objectName: "map-field"
    color: "#010103"
    clip: true
    radius: 8
    activeFocusOnTab: true
    required property var items
    required property int grain
    required property int strength
    required property bool motion
    property int density: 100
    property bool detail: false
    property string centerLabel: ""
    property int selected: -1
    property string message: ""
    signal activated(int index)
    signal retreat()
    signal toolsRequested()
    readonly property bool reduced: Application.styleHints.accessibility?.motionPreference === (Qt.ReducedMotion ?? -1)
    property var scene: null
    property var emphasis: []
    property real phase: 0
    property real bend: 0
    property real angle: 0
    property real goal: 0
    property real velocity: 0
    property real zoom: 1
    property real dx: 0
    property real dy: 0
    property real reveal: 1
    property point origin: Qt.point(width / 2, height / 2)
    property int hoveredNode: -1
    property bool settling: false
    readonly property int lit: hoveredNode >= 0 ? hoveredNode : selected
    readonly property real scaleFactor: Math.min(width / 728, height / 756) * zoom * (.35 + .65 * reveal)
    readonly property real pivotX: width / 2 + dx + (1 - reveal) * (origin.x - width / 2)
    readonly property real pivotY: height / 2 + dy + (1 - reveal) * (origin.y - height / 2)

    function project(node: var): point {
        const x = (node.cx - 364) * scaleFactor;
        const y = (node.cy - 378) * scaleFactor;
        return Qt.point(pivotX + x * Math.cos(angle) - y * Math.sin(angle),
                        pivotY + y * Math.cos(angle) + x * Math.sin(angle));
    }
    function fit(): void {
        dx = dy = velocity = 0;
        zoom = 1;
        goal = Math.round(angle / (2 * Math.PI)) * 2 * Math.PI;
        settling = true;
    }
    function changeZoom(factor: real): void {
        zoom = Math.max(.72, Math.min(3.5, zoom * factor));
        if (zoom <= 1) dx = dy = 0;
    }
    function choose(index: int): void {
        if (!scene || !scene.nodes[index]) return;
        origin = project(scene.nodes[index]);
        activated(index);
    }
    function rebuild(): void {
        if (!items) return;
        let seed = 500;
        for (const item of items) {
            for (const letter of item.name) seed = Math.imul(seed, 31) + letter.charCodeAt(0);
        }
        scene = Art.makeScene(items, detail, seed);
        emphasis = items.map(() => 0);
        hoveredNode = -1;
        dx = dy = goal = angle = velocity = bend = 0;
        zoom = 1;
        entrance.stop();
        if (!reduced && items.length) entrance.start();
        else reveal = 1;
        settling = true;
        ink.requestPaint();
    }
    onItemsChanged: Qt.callLater(rebuild)
    onDetailChanged: Qt.callLater(rebuild)
    onGrainChanged: dust.requestPaint()
    onStrengthChanged: ink.requestPaint()
    onDensityChanged: ink.requestPaint()
    onScaleFactorChanged: ink.requestPaint()
    onPivotXChanged: ink.requestPaint()
    onPivotYChanged: ink.requestPaint()
    onLitChanged: settling = true
    onVisibleChanged: if (visible) { dust.requestPaint(); ink.requestPaint(); }
    Component.onCompleted: Qt.callLater(rebuild)

    NumberAnimation {
        id: entrance
        target: field; property: "reveal"; from: 0; to: 1
        duration: 440; easing.type: Easing.OutCubic
    }
    FrameAnimation {
        running: field.visible && field.scene !== null && field.items.length > 0
            && (field.settling || (field.motion && !field.reduced))
        onTriggered: {
            const dt = Math.min(.05, frameTime);
            const weight = field.reduced ? 1 : 1 - Math.exp(-dt * (drag.pressed ? 60 : 24));
            if (field.motion && !field.reduced) field.phase += dt;
            if (!drag.pressed && Math.abs(field.velocity) > .01) {
                field.goal += field.velocity * dt;
                field.velocity *= Math.exp(-dt * 5.7);
            }
            const gap = field.goal - field.angle;
            field.angle += gap * weight;
            field.bend = field.reduced ? 0 : Math.tanh(gap * 3);
            let moving = Math.abs(gap) > .0005 || Math.abs(field.velocity) > .01;
            for (let i = 0; i < field.emphasis.length; i++) {
                const delta = (i === field.lit ? 1 : 0) - field.emphasis[i];
                field.emphasis[i] += delta * weight;
                moving = moving || Math.abs(delta) > .002;
            }
            field.settling = moving;
            ink.requestPaint();
        }
    }
    Canvas {
        id: dust
        anchors.fill: parent
        onWidthChanged: requestPaint()
        onHeightChanged: requestPaint()
        onPaint: if (available && width > 0 && height > 0)
            Art.paintDust(getContext("2d"), width, height, field.grain)
    }
    Canvas {
        id: ink
        anchors.fill: parent
        opacity: field.reveal
        onWidthChanged: requestPaint()
        onHeightChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d");
            ctx.reset();
            ctx.clearRect(0, 0, width, height);
            if (!field.scene || !field.scene.nodes.length) return;
            ctx.translate(field.pivotX, field.pivotY);
            ctx.rotate(field.angle);
            ctx.scale(field.scaleFactor, field.scaleFactor);
            ctx.translate(-364, -378);
            Art.paintScene(ctx, field.scene, field.phase, field.emphasis, field.bend, field.strength, field.density);
        }
    }

    Repeater {
        id: labels
        model: field.scene ? field.scene.nodes : []
        delegate: ThreadButton {
            required property var modelData
            required property int index
            readonly property var entry: field.items[index]
            readonly property point location: field.project(modelData)
            readonly property real offset: Math.min(24, field.width * .055)
            readonly property real vx: location.x - field.pivotX
            readonly property real vy: location.y - field.pivotY
            readonly property real distance: Math.max(1, Math.hypot(vx, vy))
            objectName: "map-node-" + index
            text: (entry?.name ?? "") + (entry?.folder ? "/" : "")
            suffix: !entry?.folder ? "" : entry.count < 0 ? "–" : entry.count > 1000 ? "1k+" : String(entry.count)
            hint: entry?.name ?? ""
            width: Math.min(implicitWidth, field.width * .31)
            height: 22
            x: Math.max(2, Math.min(field.width - width - 2, location.x - width / 2 + vx / distance * (width / 2 + offset)))
            // At the outer edge there may be no horizontal room beside a cluster.
            readonly property real clearance: Math.min(1, Math.abs(location.x - (x + width / 2)) / (width / 2 + offset))
            readonly property real lift: Math.max(1 - clearance, Math.abs(vy) / distance)
            y: Math.max(1, Math.min(field.height - height - 1, location.y - height / 2
                + (vy < 0 ? -1 : 1) * lift * (height / 2 + offset)))
            visible: location.x >= 0 && location.x <= field.width && location.y >= 0 && location.y <= field.height
            opacity: field.reveal * (field.lit < 0 || field.lit === index ? 1 : .56)
            font.pixelSize: field.width < 340 ? 10 : 12
            lit: index === field.selected
            onClicked: field.choose(index)
            onVisualFocusChanged: if (visualFocus) field.hoveredNode = index
        }
    }
    ThreadButton {
        id: hub
        visible: field.detail && field.items.length > 0
        x: field.pivotX - width / 2; y: field.pivotY - height / 2
        text: field.centerLabel
        hint: "Back from " + text
        font.pixelSize: 13
        width: Math.min(implicitWidth, field.width * .32)
        background: Rectangle { radius: 5; color: "#ed131316"; border.color: "#38373b" }
        onClicked: field.retreat()
    }
    MouseArea {
        id: drag
        anchors.fill: parent
        hoverEnabled: true
        acceptedButtons: Qt.LeftButton | Qt.RightButton
        cursorShape: pressed ? Qt.ClosedHandCursor : field.hoveredNode >= 0 ? Qt.PointingHandCursor : Qt.OpenHandCursor
        property point start
        property point last
        property point axis
        property bool moved: false
        property bool panning: false
        property real lastTime: 0
        property int pressedIndex: -1

        function hit(x: real, y: real): int {
            if (hub.visible && hub.contains(hub.mapFromItem(drag, x, y))) return -2;
            let best = -1;
            let range = Math.max(17, width * .057);
            for (let i = 0; i < labels.count; i++) {
                const label = labels.itemAt(i);
                if (!label || !label.visible || !field.scene.nodes[i]) continue;
                if (label.contains(label.mapFromItem(drag, x, y))) return i;
                const center = field.project(field.scene.nodes[i]);
                const distance = Math.hypot(x - center.x, y - center.y);
                if (distance < range) { best = i; range = distance; }
            }
            return best;
        }
        onPressed: mouse => {
            field.forceActiveFocus();
            field.velocity = 0;
            field.goal = field.angle;
            start = last = Qt.point(mouse.x, mouse.y);
            lastTime = Date.now();
            moved = false;
            pressedIndex = hit(mouse.x, mouse.y);
            panning = (mouse.modifiers & Qt.ShiftModifier) || (field.zoom > 1 && pressedIndex === -1);
        }
        onPositionChanged: mouse => {
            if (!pressed) {
                field.hoveredNode = hit(mouse.x, mouse.y);
                return;
            }
            if (!moved && Math.hypot(mouse.x - start.x, mouse.y - start.y) < 3) return;
            const sx = mouse.x - last.x;
            const sy = mouse.y - last.y;
            if (!moved) {
                const direction = Math.abs(sx) >= Math.abs(sy) ? Math.sign(sx) : -Math.sign(sy);
                const length = Math.hypot(sx, sy) || 1;
                axis = Qt.point(direction * sx / length, direction * sy / length);
                moved = true;
                field.hoveredNode = -1;
            }
            if (panning) {
                field.dx = Math.max(-width * field.zoom / 2, Math.min(width * field.zoom / 2, field.dx + sx));
                field.dy = Math.max(-height * field.zoom / 2, Math.min(height * field.zoom / 2, field.dy + sy));
            } else {
                // Signed angular steps stay continuous at the seam. Blend toward a
                // straight swipe near the pivot where the angle is ill-defined.
                const x = last.x - field.pivotX;
                const y = last.y - field.pivotY;
                const r = Math.hypot(x, y);
                const next = Math.hypot(x + sx, y + sy);
                const turn = Math.atan2(x * sy - y * sx, x * (x + sx) + y * (y + sy));
                const linear = (axis.x * sx + axis.y * sy) / (width * .28);
                const outside = Math.min(1, Math.max(0, (Math.min(r, next) / width - .035) * 11));
                const tangent = Math.abs(x * sy - y * sx) / Math.max(1, r * Math.hypot(sx, sy));
                const change = linear + (turn - linear) * outside * tangent;
                const now = Date.now();
                const speed = change * 1000 / Math.max(8, now - lastTime);
                field.velocity = field.reduced ? 0 : Math.max(-4, Math.min(4, field.velocity * .65 + speed * .35));
                field.goal += change;
                field.settling = true;
                lastTime = now;
            }
            last = Qt.point(mouse.x, mouse.y);
        }
        onReleased: mouse => {
            if (Date.now() - lastTime > 75) field.velocity = 0;
            if (moved) return;
            if (mouse.button === Qt.RightButton || pressedIndex === -1) field.toolsRequested();
            else if (pressedIndex === -2) field.retreat();
            else field.choose(pressedIndex);
        }
        onExited: field.hoveredNode = -1
        onCanceled: field.velocity = 0
        onWheel: wheel => field.changeZoom(Math.exp(wheel.angleDelta.y * .0015))
    }
    Rectangle {
        anchors.fill: parent
        visible: field.message !== ""
        color: field.color; radius: field.radius
    }
    Text {
        anchors.centerIn: parent
        visible: field.message !== ""
        width: parent.width - 48
        text: field.message
        textFormat: Text.PlainText
        wrapMode: Text.Wrap
        color: "#bdbdc6"; font.pixelSize: 13
        horizontalAlignment: Text.AlignHCenter
    }
    Keys.onPressed: event => {
        if (event.key === Qt.Key_Space || event.key === Qt.Key_Menu) field.toolsRequested();
        else if (event.key === Qt.Key_Plus || event.key === Qt.Key_Equal) field.changeZoom(1.25);
        else if (event.key === Qt.Key_Minus) field.changeZoom(.8);
        else if (event.key === Qt.Key_0) field.fit();
        else if ([Qt.Key_Left, Qt.Key_Up, Qt.Key_Right, Qt.Key_Down].includes(event.key)) {
            field.velocity = 0;
            field.goal += (event.key === Qt.Key_Left || event.key === Qt.Key_Up ? -1 : 1) * Math.PI / 12;
            field.settling = true;
        } else return;
        event.accepted = true;
    }
}
