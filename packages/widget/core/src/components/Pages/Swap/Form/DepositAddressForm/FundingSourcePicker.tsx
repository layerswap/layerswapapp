import { FC } from "react";
import { ChevronDown } from "lucide-react";
import { FundingLogo, FundingPicker, useFundingOptions } from "@/components/Input/FundingPicker";

/** "From" row of the manual layout. Naming an exchange limits the Send row to networks it can withdraw to. */
const FundingSourcePicker: FC<{ onChange: () => void }> = ({ onChange }) => {
    const { options, selected, select, isLocked } = useFundingOptions(onChange);
    if (options.length < 2) return null;

    return (
        <div className="flex items-center gap-2">
            <span className="w-24 shrink-0 text-sm text-secondary-text tracking-wide">From</span>
            <div className="flex-1 min-w-0">
                <FundingPicker options={options} onSelect={select}>
                    {open => (
                        <button
                            type="button"
                            onClick={open}
                            disabled={isLocked}
                            aria-label={`Sending from: ${selected.label}`}
                            className="w-full flex items-center text-left min-w-0 bg-secondary-500 hover:bg-secondary-400/70 rounded-xl pl-4 pr-0 py-3 transition-colors disabled:cursor-not-allowed"
                        >
                            <FundingLogo option={selected} />
                            <span className="ml-2 grow truncate text-base leading-5 font-medium text-primary-text">{selected.label}</span>
                            <span className="ml-auto px-2 pointer-events-none">
                                <ChevronDown className="h-4 w-4 text-secondary-text" aria-hidden="true" />
                            </span>
                        </button>
                    )}
                </FundingPicker>
            </div>
        </div>
    );
};

export default FundingSourcePicker;
