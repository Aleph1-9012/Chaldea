// SPDX-License-Identifier: 0BSD
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import Quickshell.Wayland

ShellRoot {
    id: shell
    readonly property bool wayland: Qt.platform.pluginName.startsWith("wayland")

    LazyLoader {
        active: shell.wayland
        WlrLayershell {
            readonly property panelAnchors placement: ({
                bottom: true, left: widget.desktopColumn === 0, right: widget.desktopColumn === 2
            })
            anchors: placement
            margins { left: 24; bottom: 24; right: 24 }
            layer: WlrLayer.Bottom
            keyboardFocus: WlrKeyboardFocus.OnDemand
            exclusiveZone: 0
            color: "transparent"
            readonly property int columnWidth: Math.floor(((widget.Screen.width || 1440) - 96) / 3)
            implicitWidth: Math.min(widget.implicitWidth, Math.max(280, columnWidth))
            implicitHeight: Math.max(265, Math.round(implicitWidth * widget.implicitHeight / widget.implicitWidth))
            Widget { id: widget; anchors.fill: parent }
        }
    }

    LazyLoader {
        active: !shell.wayland
        Window {
            visible: true
            flags: Qt.Tool | Qt.FramelessWindowHint | Qt.WindowStaysOnBottomHint
            color: "transparent"
            width: content.implicitWidth
            height: content.implicitHeight
            Widget { id: content; anchors.fill: parent }
        }
    }
}
