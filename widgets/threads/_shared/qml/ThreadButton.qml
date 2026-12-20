// SPDX-License-Identifier: 0BSD
import QtQuick
import QtQuick.Controls.Basic

AbstractButton {
    id: control
    property string hint: text
    property string suffix: ""
    property bool lit: false
    property color ink: "#d7d6d9"
    implicitWidth: Math.max(28, label.implicitWidth + extra.implicitWidth + 14)
    implicitHeight: 28
    font.pixelSize: 12
    hoverEnabled: true
    Accessible.name: hint
    ToolTip.visible: hovered && hint !== text
    ToolTip.text: hint
    ToolTip.delay: 550
    contentItem: Item {
        Text {
            id: label
            width: parent.width - extra.implicitWidth; height: parent.height
            text: control.text
            textFormat: Text.PlainText
            color: !control.enabled ? "#54545a" : control.lit ? "#ffca7a" : control.ink
            font: control.font
            horizontalAlignment: Text.AlignHCenter
            verticalAlignment: Text.AlignVCenter
            elide: Text.ElideMiddle
        }
        Text {
            id: extra
            anchors.right: parent.right; anchors.verticalCenter: parent.verticalCenter
            rightPadding: control.suffix ? 6 : 0
            text: control.suffix; textFormat: Text.PlainText
            font.pixelSize: 10; color: "#929299"
        }
    }
    background: Rectangle {
        radius: 5
        color: control.down ? "#38383d" : control.lit ? "#251f18" : control.hovered ? "#242429" : "transparent"
        border.color: control.visualFocus ? "#ffca7a" : "transparent"
    }
}
