"use client";
import clsx from "clsx";

export function SegmentedSwitcher<T extends string>({ label, options, value, onChange }: {
    label: string;
    options: { value: T; label: string }[];
    value: T;
    onChange: (value: T) => void;
}) {
    return (
        <div className="bg-secondary-700 hover:brightness-110 transition-colors duration-200 rounded-xl p-2">
            <div className="flex items-center justify-between gap-2 px-2 h-12">
                <label className="text-lg text-primary-text">{label}</label>
                <div className="flex items-center bg-secondary-500 rounded-lg p-1 gap-1">
                    {options.map((opt) => (
                        <button
                            key={opt.value}
                            type="button"
                            onClick={() => onChange(opt.value)}
                            className={clsx(
                                "rounded-md px-4 py-1.5 text-base transition-colors duration-200 cursor-pointer",
                                value === opt.value
                                    ? "bg-secondary-300 text-primary-text"
                                    : "bg-transparent text-secondary-text hover:bg-secondary-400"
                            )}
                        >
                            {opt.label}
                        </button>
                    ))}
                </div>
            </div>
        </div>
    );
}
