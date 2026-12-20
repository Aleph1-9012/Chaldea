// SPDX-License-Identifier: 0BSD
import QtQuick
import QtQuick.Window
import Quickshell

ShellRoot {
    Window {
        visible: true
        title: "Chaldea / Drive storage"
        width: storage.implicitWidth + 32
        height: storage.implicitHeight + 32
        minimumWidth: 312
        minimumHeight: storage.implicitHeight + 32
        color: "#0b0c0d"
        Widget { id: storage; anchors.centerIn: parent; width: parent.width - 32 }
    }
}
