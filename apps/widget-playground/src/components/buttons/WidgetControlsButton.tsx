"use client";
import { setWidgetControl } from "@layerswap/widget";

const controls = [
    { label: "Open source picker", onClick: () => setWidgetControl({ openPicker: "from" }) },
    { label: "Add funds to Base", onClick: () => setWidgetControl({ to: "BASE_MAINNET", toAsset: "USDC" }) },
    { label: "Move funds out of Starknet", onClick: () => setWidgetControl({ from: "STARKNET_MAINNET", fromAsset: "USDC" }) },
];

export function WidgetControlsButton() {
    return (
        <div className="flex flex-col gap-3 px-2 pb-1">
            {controls.map(({ label, onClick }) => (
                <button key={label} type="button" onClick={onClick}
                    className="w-full p-3 rounded-xl text-lg leading-6 bg-secondary hover:bg-secondary-400 transition-colors cursor-pointer">
                    {label}
                </button>
            ))}
        </div>
    );
}

export const WidgetControlsButtonTrigger = () => (
    <div className="flex justify-between w-full">
        <label>Widget controls</label>
    </div>
);
