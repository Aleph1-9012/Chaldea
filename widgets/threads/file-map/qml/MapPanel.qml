// SPDX-License-Identifier: 0BSD
pragma ComponentBehavior: Bound
import QtQuick
import QtQuick.Controls.Basic as Controls
import Quickshell

FocusScope {
    id: panel
    property int grain
    property int strength
    property bool motion
    property int density: 100
    property var page: null
    property var selected: null
    property string failure: ""
    property string location: "~"
    property bool showHidden: false
    property bool toolsOpen: false
    property bool busy: false
    property bool nested: false
    property bool canBack: false
    property bool canUp: false
    property string prompt: "Filter this folder"
    property string emptyText: "Empty folder"
    readonly property string query: filter.text
    readonly property int pageNumber: page?.page ?? 0
    readonly property int pages: Math.max(1, Math.ceil((page?.count ?? 0) / 7))
    signal navigate(string path)
    signal openGroup(var entry)
    signal goBack()
    signal goUp()
    signal reload(int number)
    signal pageRequested(int number)
    signal search()

    implicitWidth: 430
    implicitHeight: 446
    focus: true

    function present(result: var): void {
        failure = "";
        selected = null;
        page = result;
        location = result.path;
        if (!pathBox.activeFocus) pathBox.text = location;
    }
    function showTools(): void {
        selected = null;
        toolsOpen = true;
    }
    function dismiss(): void {
        toolsOpen = false;
        selected = null;
        graph.forceActiveFocus();
    }
    function editPath(): void {
        showTools();
        pathBox.text = location;
        pathBox.forceActiveFocus();
        pathBox.selectAll();
    }
    function editQuery(): void {
        showTools();
        filter.forceActiveFocus();
        filter.selectAll();
    }
    function clearQuery(): void {
        typing.stop();
        filter.clear();
        dismiss();
    }
    function back(): void {
        if (selected || toolsOpen) dismiss();
        else if (canBack) goBack();
        else if (query.length) { clearQuery(); search(); }
        else if (canUp) goUp();
    }
    function activate(index: int): void {
        const item = page?.items[index];
        if (!item || busy) return;
        toolsOpen = false;
        if (item.folder) openGroup(item);
        else selected = item === selected ? null : item;
    }
    function sizeText(value: real): string {
        const units = ["B", "KB", "MB", "GB", "TB", "PB"];
        let index = 0;
        while (value >= 1000 && index < units.length - 1) { value /= 1000; index++; }
        return value.toFixed(index ? 1 : 0) + " " + units[index];
    }
    component Label: Text {
        textFormat: Text.PlainText
        color: "#eeedf3"
        font.pixelSize: 12
        elide: Text.ElideMiddle
        verticalAlignment: Text.AlignVCenter
    }
    component Input: Controls.TextField {
        color: "#e7e6ef"
        placeholderTextColor: "#96969e"
        selectedTextColor: "#141416"
        selectionColor: "#ffca7a"
        selectByMouse: true
        font.pixelSize: 12
        height: 29
        width: parent.width
        background: Rectangle {
            color: "#19191e"; radius: 4; border.color: parent.activeFocus ? "#686872" : "#323239"
        }
        Keys.onEscapePressed: panel.dismiss()
    }

    ThreadField {
        id: graph
        anchors.fill: parent
        focus: true
        grain: panel.grain; strength: panel.strength; motion: panel.motion; density: panel.density
        items: panel.page?.items ?? []
        detail: panel.nested
        centerLabel: panel.page?.name ?? ""
        selected: panel.page?.items.indexOf(panel.selected) ?? -1
        message: panel.failure || (!items.length ? (panel.busy ? "Reading…" : panel.emptyText) : "")
        enabled: !panel.failure
        onActivated: index => panel.activate(index)
        onRetreat: { panel.dismiss(); panel.goBack(); }
        onToolsRequested: {
            if (panel.toolsOpen || panel.selected) panel.dismiss();
            else panel.editQuery();
        }
    }
    TapHandler {
        enabled: !!panel.failure
        onTapped: panel.editPath()
    }

    // The controls sit over the artwork only while the user is navigating.
    Rectangle {
        id: tools
        objectName: "map-tools"
        visible: panel.toolsOpen
        anchors.bottom: parent.bottom; anchors.horizontalCenter: parent.horizontalCenter
        anchors.bottomMargin: 8
        width: parent.width - 16; height: inputs.height + 16
        color: "#fa131316"; radius: 8; border.color: "#37373c"
        MouseArea { anchors.fill: parent }
        Column {
            id: inputs
            x: 8; y: 8; width: parent.width - 16
            spacing: 5
            Input {
                id: filter
                objectName: "map-filter"
                placeholderText: panel.prompt
                Accessible.name: placeholderText
                onTextEdited: typing.restart()
                onAccepted: { typing.stop(); panel.search(); panel.dismiss(); }
                Timer { id: typing; interval: 230; onTriggered: panel.search() }
            }
            Input {
                id: pathBox
                objectName: "map-path"
                font.family: "monospace"; font.pixelSize: 11
                text: panel.location
                Accessible.name: "Folder path"
                onAccepted: {
                    const next = text;
                    panel.dismiss();
                    panel.navigate(next);
                }
                onActiveFocusChanged: if (!activeFocus) text = panel.location
            }
            Row {
                width: parent.width
                ThreadButton {
                    objectName: "map-back"
                    text: "←"; hint: "Back"; enabled: panel.canBack
                    onClicked: { panel.dismiss(); panel.goBack(); }
                }
                ThreadButton {
                    objectName: "map-up"
                    text: "↑"; hint: "Parent folder"; enabled: panel.canUp
                    onClicked: { panel.dismiss(); panel.goUp(); }
                }
                ThreadButton {
                    objectName: "map-hidden"
                    text: "···"; hint: panel.showHidden ? "Hide dotfiles" : "Show dotfiles"; lit: panel.showHidden
                    onClicked: { panel.showHidden = !panel.showHidden; panel.reload(0); }
                }
                ThreadButton {
                    objectName: "map-refresh"
                    text: "↻"; hint: "Refresh"
                    onClicked: panel.reload(panel.pageNumber)
                }
                ThreadButton {
                    text: "↗"; hint: "Open folder in file manager"
                    enabled: panel.location.startsWith("/")
                    onClicked: Quickshell.execDetached(["xdg-open", panel.location])
                }
                Label {
                    width: parent.width - 7 * 28
                    height: 28
                    font.pixelSize: 11; color: "#aaaab1"
                    text: panel.busy ? "…" : (panel.pageNumber + 1) + " / " + panel.pages + (panel.page?.partial ? "+" : "")
                    horizontalAlignment: Text.AlignHCenter
                }
                ThreadButton {
                    objectName: "map-previous"
                    text: "‹"; font.pixelSize: 18; hint: "Previous page"
                    enabled: panel.pageNumber > 0 && !panel.busy
                    onClicked: panel.pageRequested(panel.pageNumber - 1)
                }
                ThreadButton {
                    objectName: "map-next"
                    text: "›"; font.pixelSize: 18; hint: "Next page"
                    enabled: panel.pageNumber + 1 < panel.pages && !panel.busy
                    onClicked: panel.pageRequested(panel.pageNumber + 1)
                }
            }
        }
    }

    ThreadWorker {
        id: reveal
        script: "folders.py"
        property string path: ""
        property string error: ""
        onFailed: reason => error = reason
    }

    Rectangle {
        id: details
        objectName: "map-details"
        visible: panel.selected !== null
        x: graph.x + 8; y: graph.y + graph.height - height - 8
        width: graph.width - 16; height: 77
        color: "#fa19191e"; radius: 7; border.color: "#39393f"
        MouseArea { anchors.fill: parent }
        Label {
            x: 12; y: 8; width: parent.width - 90; height: 18
            text: panel.selected?.name ?? ""
            font.weight: Font.Medium
        }
        Label {
            x: 12; y: 30; width: parent.width - 24; height: 16; font.pixelSize: 10
            text: panel.selected?.path ?? ""; color: "#aaaab3"; font.family: "monospace"
        }
        Label {
            x: 12; y: 50; width: parent.width - 64; height: 17; font.pixelSize: 10
            color: "#c2c2ca"
            text: reveal.error && reveal.path === panel.selected?.path ? reveal.error
                  : (panel.selected?.kind ?? "") + (panel.selected?.size !== undefined ? "  ·  " + panel.sizeText(panel.selected.size) : "")
                  + (panel.selected?.modified ? "  ·  " + panel.selected.modified : "")
        }
        ThreadButton {
            objectName: "map-open"
            anchors.right: parent.right; anchors.rightMargin: 6; y: 3
            visible: panel.selected?.openable ?? false
            enabled: !reveal.busy
            text: "Open ↗"; hint: "Show file in containing folder"
            onClicked: {
                reveal.error = "";
                reveal.path = panel.selected.path;
                reveal.request(["--reveal", reveal.path]);
            }
        }
        ThreadButton {
            anchors.right: parent.right; anchors.rightMargin: 6; y: 42
            text: "×"; hint: "Close file details"
            onClicked: panel.selected = null
        }
    }

    Keys.onEscapePressed: back()
    Keys.onPressed: event => {
        const ctrl = event.modifiers & Qt.ControlModifier;
        if (ctrl && event.key === Qt.Key_L) editPath();
        else if (ctrl && event.key === Qt.Key_F) editQuery();
        else if (ctrl && event.key === Qt.Key_H) { showHidden = !showHidden; reload(0); }
        else if (event.key === Qt.Key_F5) reload(pageNumber);
        else if (event.key === Qt.Key_PageDown && pageNumber + 1 < pages) pageRequested(pageNumber + 1);
        else if (event.key === Qt.Key_PageUp && pageNumber > 0) pageRequested(pageNumber - 1);
        else if (event.key === Qt.Key_Backspace && !pathBox.activeFocus && !filter.activeFocus) back();
        else if (!toolsOpen && !ctrl && !(event.modifiers & (Qt.AltModifier | Qt.MetaModifier))
                 && event.text.length === 1 && event.text >= "!") {
            editQuery();
            filter.text = event.text;
            typing.restart();
        } else return;
        event.accepted = true;
    }
}
