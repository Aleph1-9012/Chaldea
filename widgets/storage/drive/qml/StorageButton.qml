// SPDX-License-Identifier: 0BSD
import QtQuick
import QtQuick.Controls.Basic

Button {
    id: control
    property bool selected: false
    property color focusColor: "#9abfff"
    leftPadding: 10
    rightPadding: 10
    topPadding: 5
    bottomPadding: 5
    implicitHeight: 32
    font.pixelSize: 12
    contentItem: Text {
        text: control.text
        textFormat: Text.PlainText
        font: control.font
        color: control.enabled ? "#eeeef0" : "#8d8e92"
        horizontalAlignment: Text.AlignHCenter
        verticalAlignment: Text.AlignVCenter
        elide: Text.ElideRight
    }
    background: Rectangle {
        radius: 4
        color: control.selected ? "#333438" : control.hovered ? "#232427" : "transparent"
        border.color: control.visualFocus ? control.focusColor : "transparent"
    }
}
