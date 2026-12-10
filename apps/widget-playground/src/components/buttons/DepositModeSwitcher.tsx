"use client";
import { useWidgetContext } from "@/context/ConfigContext";
import type { DepositMode } from "@layerswap/widget";
import { SegmentedSwitcher } from "./SegmentedSwitcher";

const modes: { value: DepositMode; label: string }[] = [
    { value: "inline", label: "Inline" },
    { value: "button", label: "Button" },
];

export function DepositModeSwitcher() {
    const { depositProps, updateDepositProp } = useWidgetContext();
    return <SegmentedSwitcher label="Mode" options={modes} value={depositProps.mode ?? "inline"} onChange={(mode) => updateDepositProp("mode", mode)} />;
}
