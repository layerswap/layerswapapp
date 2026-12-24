"use client";
import { useWidgetContext, type ConnectMode } from "@/context/ConfigContext";
import { SegmentedSwitcher } from "./SegmentedSwitcher";

const modes: { value: ConnectMode; label: string }[] = [
    { value: "modal", label: "Modal" },
    { value: "drawer", label: "Drawer" },
    { value: "inline", label: "Inline" },
];

export function ConnectModeSwitcher() {
    const { connectMode, updateConnectMode } = useWidgetContext();
    return <SegmentedSwitcher label="Mode" options={modes} value={connectMode} onChange={updateConnectMode} />;
}
