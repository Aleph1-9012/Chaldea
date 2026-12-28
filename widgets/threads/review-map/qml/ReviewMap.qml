// SPDX-License-Identifier: 0BSD
pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic as Controls
import "Puzzle.js" as Puzzle
import "ReviewBook.js" as Book

Item {
    id: map
    required property var files
    required property var marks
    required property int current
    required property color accent
    required property int speed
    required property bool reduced
    signal open(int index)
    signal page(int index)

    readonly property var points: [[528,136],[611,136],[694,136],[500,218],[582,218],[664,218],
        [746,218],[494,300],[574,300],[489,382],[570,382],[563,466]]
    readonly property int start: Math.floor(current / 12) * 12
    readonly property int pages: Math.ceil(files.length / 12)
    readonly property int count: Math.min(files.length - start, 12)
    readonly property int hot: preview >= start && preview < start + count ? preview : current
    readonly property var item: files[hot]
    readonly property int status: marks[hot] ?? 0
    readonly property bool wide: width >= 590
    readonly property real zoom: Math.min(tray.width / 436, tray.height / 564)
    readonly property real lensX: tray.x + tray.width / 2 + (points[hot - start][0] - 641) * zoom
    readonly property real lensY: tray.y + tray.height / 2 + (points[hot - start][1] - 317) * zoom
    property int preview: -1
    property bool fromMap: false
    property real spin: 0
    property real extension: 0
    property int direction: 1
    property real phase: 1

    function duration(ms: int): int {
        return reduced ? 0 : Math.round(ms * 100 / speed);
    }

    function previewFile(index: int, symbol: bool): void {
        leave.stop();
        preview = index;
        fromMap = symbol;
    }

    function turn(step: int): void {
        const next = (start / 12 + step + pages) % pages;
        direction = step;
        preview = -1;
        page(next * 12);
        if (reduced) {
            spin = 0;
            extension = 0;
            phase = 1;
        } else {
            spinAnimation.from = spin;
            spinAnimation.to = 360 * step;
            flip.restart();
        }
    }

    onCurrentChanged: preview = -1
    onVisibleChanged: if (!visible) preview = -1
    onSpinChanged: art.requestPaint()
    onExtensionChanged: art.requestPaint()

    Timer {
        id: leave
        interval: 120
        onTriggered: map.preview = -1
    }

    ParallelAnimation {
        id: flip
        NumberAnimation {
            id: spinAnimation
            target: map
            property: "spin"
            duration: map.duration(800)
            easing.type: Easing.InOutCubic
        }
        SequentialAnimation {
            NumberAnimation { target: map; property: "extension"; to: 1; duration: map.duration(400); easing.type: Easing.OutSine }
            NumberAnimation { target: map; property: "extension"; to: 0; duration: map.duration(400); easing.type: Easing.InSine }
        }
        NumberAnimation { target: map; property: "phase"; from: 0; to: 1; duration: map.duration(500); easing.type: Easing.OutCubic }
        onFinished: map.spin = 0
    }

    component FileTarget: Controls.AbstractButton {
        id: target
        required property int index
        property bool symbol: false
        readonly property int fileIndex: map.start + index
        readonly property int mark: map.marks[fileIndex] ?? 0
        readonly property bool active: fileIndex === map.hot
        readonly property color ink: mark === 1 ? "#1a624e" : mark === 2 || active ? map.accent : "#1a191c"
        text: Book.symbol(fileIndex, mark)
        Accessible.name: (map.files[fileIndex]?.path ?? "") + ", " + ["To check", "Checked", "Flagged"][mark]
        hoverEnabled: true
        onClicked: map.open(fileIndex)
        onHoveredChanged: {
            if (hovered) map.previewFile(fileIndex, symbol);
            else leave.restart();
        }
        onVisualFocusChanged: {
            if (visualFocus) map.previewFile(fileIndex, symbol);
            else leave.restart();
        }
        background: Rectangle {
            radius: target.symbol ? height / 2 : 2
            color: target.active && !target.symbol ? Qt.rgba(target.ink.r, target.ink.g, target.ink.b, .055) : "transparent"
            border.color: target.visualFocus ? map.accent : "transparent"
        }
    }

    Item {
        id: tray
        anchors.top: parent.top
        anchors.bottom: picker.top
        anchors.topMargin: 4
        anchors.bottomMargin: 4
        width: map.wide ? map.width * .51 : map.width

        Canvas {
            id: art
            anchors.fill: parent
            readonly property url sheet: Qt.resolvedUrl("texture.png")
            property real glassX: map.lensX - tray.x
            property real glassY: map.lensY - tray.y
            Behavior on glassX { NumberAnimation { duration: map.duration(260); easing.type: Easing.OutCubic } }
            Behavior on glassY { NumberAnimation { duration: map.duration(260); easing.type: Easing.OutCubic } }
            onGlassXChanged: requestPaint()
            onGlassYChanged: requestPaint()
            onWidthChanged: requestPaint()
            onHeightChanged: requestPaint()
            onImageLoaded: requestPaint()
            Component.onCompleted: loadImage(sheet)

            function drawSheet(painter: var): void {
                if (isImageLoaded(sheet)) {
                    painter.drawImage(sheet, 426, 38, 430, 558);
                }

                Puzzle.joinery(painter, 52 + map.spin, Math.floor(map.start / 12) % 3, map.extension);
            }

            onPaint: {
                const painter = getContext("2d");
                painter.reset();
                painter.clearRect(0, 0, width, height);
                if (map.zoom <= 0) return;

                painter.save();
                painter.translate(width / 2 - 641 * map.zoom, height / 2 - 317 * map.zoom);
                painter.scale(map.zoom, map.zoom);
                drawSheet(painter);
                const x = (glassX - width / 2) / map.zoom + 641;
                const y = (glassY - height / 2) / map.zoom + 317;
                painter.beginPath();
                painter.arc(x, y, 53, 0, Math.PI * 2);
                painter.fillStyle = "#fbfbfa";
                painter.fill();
                painter.save();
                painter.clip();
                painter.translate(x, y);
                painter.scale(1.54, 1.54);
                painter.translate(-x, -y);
                drawSheet(painter);
                painter.restore();
                painter.beginPath();
                painter.arc(x, y, 53, 0, Math.PI * 2);
                painter.strokeStyle = "#80141418";
                painter.lineWidth = 1.5 / map.zoom;
                painter.stroke();
                painter.restore();
            }
        }

        Repeater {
            model: map.count
            delegate: FileTarget {
                id: key
                symbol: true
                objectName: "review-key-" + index
                width: 78 * map.zoom
                height: width
                x: tray.width / 2 + (map.points[index][0] - 641) * map.zoom - width / 2
                y: tray.height / 2 + (map.points[index][1] - 317) * map.zoom - height / 2
                contentItem: Text {
                    text: key.text
                    font.family: "DejaVu Sans"
                    font.pixelSize: Math.max(12, Math.round(39 * map.zoom))
                    horizontalAlignment: Text.AlignHCenter
                    verticalAlignment: Text.AlignVCenter
                    scale: key.active ? 1.54 : 1
                    color: key.ink
                    opacity: map.phase * (map.preview < 0 || key.active ? 1 : .52)
                    Behavior on color { ColorAnimation { duration: map.duration(150) } }
                    Behavior on scale { NumberAnimation { duration: map.duration(230); easing.type: Easing.OutCubic } }
                    Behavior on opacity { NumberAnimation { duration: map.duration(130) } }
                }
            }
        }

        Controls.AbstractButton {
            id: puzzle
            objectName: "review-turn"
            width: 186 * map.zoom
            height: 204 * map.zoom
            x: tray.width / 2 + 66 * map.zoom - width / 2
            y: tray.height / 2 + 75 * map.zoom - height / 2
            Accessible.name: "Turn to next file group"
            enabled: map.pages > 1
            hoverEnabled: true
            onClicked: map.turn(1)
            background: Rectangle {
                color: "transparent"
                border.color: puzzle.visualFocus ? map.accent : "transparent"
                radius: 8
            }
            DragHandler {
                id: drag
                target: null
                cursorShape: active ? Qt.ClosedHandCursor : Qt.OpenHandCursor
                onActiveChanged: {
                    if (active) {
                        flip.stop();
                        map.preview = -1;
                        map.phase = 1;
                    } else {
                        map.turn(map.spin < -10 ? -1 : 1);
                    }
                }
                onActiveTranslationChanged: if (active) {
                    map.spin = Math.max(-260, Math.min(260, activeTranslation.x * 1.6));
                    map.extension = Math.min(1, Math.abs(map.spin) / 60);
                }
            }
        }
    }

    Column {
        id: names
        visible: map.wide
        anchors.left: tray.right
        anchors.right: parent.right
        anchors.rightMargin: 16
        anchors.verticalCenter: tray.verticalCenter
        Repeater {
            model: map.wide ? map.count : 0
            delegate: FileTarget {
                id: entry
                width: names.width
                height: Math.min(33, tray.height / 12)
                opacity: map.preview >= 0 && map.fromMap && !active ? .52 : 1
                contentItem: Row {
                    spacing: 8
                    Text {
                        width: 24
                        height: parent.height
                        text: entry.text
                        color: entry.ink
                        font.pixelSize: 17
                        verticalAlignment: Text.AlignVCenter
                        horizontalAlignment: Text.AlignHCenter
                    }
                    Text {
                        width: parent.width - 58
                        height: parent.height
                        text: map.files[entry.fileIndex]?.name ?? ""
                        textFormat: Text.PlainText
                        elide: Text.ElideMiddle
                        color: entry.ink
                        font.family: "monospace"
                        font.pixelSize: 13
                        verticalAlignment: Text.AlignVCenter
                    }
                    Text {
                        text: entry.active ? "→" : ""
                        color: entry.ink
                        height: parent.height
                        verticalAlignment: Text.AlignVCenter
                    }
                }
            }
        }
    }

    Rectangle {
        id: picker
        anchors.bottom: parent.bottom
        width: parent.width
        height: map.width < 370 ? 56 : 70
        color: "#fbfbfa"
        Rectangle { width: parent.width; height: 1; color: "#e3e2e0" }

        Controls.AbstractButton {
            id: chosen
            objectName: "review-chosen"
            anchors.left: parent.left
            anchors.leftMargin: 12
            anchors.right: paging.left
            anchors.rightMargin: 5
            height: parent.height
            hoverEnabled: true
            Accessible.name: "Review " + (map.item?.path ?? "")
            onHoveredChanged: if (hovered) leave.stop()
            onClicked: map.open(map.hot)
            background: Rectangle { color: "transparent"; border.color: chosen.visualFocus ? map.accent : "transparent" }
            contentItem: Row {
                spacing: 8
                Text {
                    visible: map.width >= 465
                    width: 26
                    height: parent.height
                    text: Book.symbol(map.hot, map.status)
                    font.pixelSize: 24
                    color: map.status === 1 ? "#1a624e" : map.accent
                    verticalAlignment: Text.AlignVCenter
                }
                Column {
                    width: parent.width - (map.width >= 465 ? 34 : 0)
                    anchors.verticalCenter: parent.verticalCenter
                    spacing: 5
                    Text {
                        width: parent.width
                        text: map.item?.path ?? ""
                        textFormat: Text.PlainText
                        elide: Text.ElideLeft
                        font.family: "monospace"
                        font.pixelSize: 13
                        color: chosen.hovered ? map.accent : "#19181b"
                    }
                    Row {
                        spacing: 8
                        Text { visible: map.width >= 370; text: "File " + (map.hot + 1); color: "#626168"; font.pixelSize: 11 }
                        Text { text: map.item?.kind === "binary" ? "Binary" : "+" + (map.item?.added ?? 0); color: "#1a624e"; font.pixelSize: 11 }
                        Text { visible: map.item?.kind !== "binary"; text: "−" + (map.item?.removed ?? 0); color: map.accent; font.pixelSize: 11 }
                        Text { text: ["To check","Checked","Flagged"][map.status]; color: ["#626168","#1a624e",map.accent][map.status]; font.pixelSize: 11 }
                    }
                }
            }
        }

        Row {
            id: paging
            anchors.right: parent.right
            anchors.rightMargin: 8
            anchors.verticalCenter: parent.verticalCenter
            visible: map.pages > 1
            PageButton { text: "‹"; Accessible.name: "Previous files"; onClicked: map.turn(-1) }
            Text {
                height: 38
                verticalAlignment: Text.AlignVCenter
                text: (map.start / 12 + 1) + " / " + map.pages
                color: "#626168"
                font.pixelSize: 11
            }
            PageButton { text: "›"; Accessible.name: "Next files"; onClicked: map.turn(1) }
        }
    }

    component PageButton: Controls.AbstractButton {
        id: control
        width: 32
        height: 38
        hoverEnabled: true
        background: Rectangle { color: "transparent"; border.color: control.visualFocus ? map.accent : "transparent" }
        contentItem: Text {
            text: control.text
            font.pixelSize: 24
            horizontalAlignment: Text.AlignHCenter
            verticalAlignment: Text.AlignVCenter
            color: control.hovered ? map.accent : "#19181b"
        }
    }
}
