// SPDX-License-Identifier: 0BSD
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell.Hyprland

QtObject {
    id: backend

    readonly property bool connected: Hyprland.requestSocketPath !== "" && Hyprland.focusedMonitor !== null
    readonly property int activeWorkspace: Hyprland.focusedWorkspace?.id ?? -1
    readonly property string focusedWindow: canonicalAddress(Hyprland.activeToplevel?.address ?? "")
    readonly property var workspaces: Hyprland.workspaces.values
    readonly property var windows: readWindows()

    function canonicalAddress(raw: string): string {
        if (!/^(?:0x)?[0-9a-f]+$/i.test(raw)) return "";

        return "0x" + raw.replace(/^0x/i, "").toLowerCase();
    }

    function readWindows(): var {
        const records = [];

        for (const client of Hyprland.toplevels.values) {
            const address = canonicalAddress(client.address);
            const workspace = client.workspace?.id ?? -1;
            const data = client.lastIpcObject;

            if (!address || workspace < 1 || workspace > 4 || data.mapped === false || data.hidden === true) continue;

            const name = data.class || data.initialClass || client.title || "Window";
            records.push({
                address,
                workspace,
                name,
                title: client.title || name,
                output: client.monitor?.name ?? ""
            });
        }

        records.sort((left, right) => left.address.localeCompare(right.address));

        return records;
    }

    function workspaceName(workspace: int): string {
        const record = workspaces.find(item => item.id === workspace);
        const name = record?.name ?? "";

        return name && name !== String(workspace) ? name : record?.monitor?.name ?? "Workspace";
    }

    function workspaceOutput(workspace: int): string {
        return workspaces.find(item => item.id === workspace)?.monitor?.name ?? "";
    }

    function switchWorkspace(workspace: int): void {
        if (!connected || workspace < 1 || workspace > 4) return;

        Hyprland.dispatch(Hyprland.usingLua
            ? 'hl.dsp.focus({ workspace = "' + workspace + '" })'
            : "workspace " + workspace);
    }

    function focusWindow(address: string): void {
        const record = windows.find(item => item.address === address);

        if (!connected || !record) return;

        const selector = "address:" + record.address;
        Hyprland.dispatch(Hyprland.usingLua
            ? 'hl.dsp.focus({ window = "' + selector + '" })'
            : "focuswindow " + selector);
    }

    function moveWindow(address: string, source: int, destination: int): bool {
        const record = windows.find(item => item.address === address);

        if (!connected || !record || record.workspace !== source || destination < 1 ||
                destination > 4 || source === destination) return false;

        const selector = "address:" + record.address;
        Hyprland.dispatch(Hyprland.usingLua
            ? 'hl.dsp.window.move({ window = "' + selector + '", workspace = "' + destination + '", follow = true })'
            : "movetoworkspace " + destination + "," + selector);

        return true;
    }

    function refresh(): void {
        if (connected) Hyprland.refreshToplevels();
    }
}
