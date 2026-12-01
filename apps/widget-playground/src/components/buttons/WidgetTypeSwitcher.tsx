"use client";
import { useWidgetContext, type WidgetType } from "@/context/ConfigContext";
import { SegmentedSwitcher } from "./SegmentedSwitcher";

const options: { value: WidgetType; label: string }[] = [
    { value: "swap", label: "Swap" },
    { value: "deposit", label: "Deposit" },
    ...(process.env.NODE_ENV === "development" ? [{ value: "connect" as const, label: "Connect" }] : []),
];

export function WidgetTypeSwitcher() {
    const { widgetType, updateWidgetType } = useWidgetContext();
    return <SegmentedSwitcher label="Widget" options={options} value={widgetType} onChange={updateWidgetType} />;
}
