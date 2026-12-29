import { FC, useMemo, useState } from "react";
import { useFormikContext } from "formik";
import { ChevronDown } from "lucide-react";
import clsx from "clsx";
import { ImageWithFallback, SearchComponent, WalletIcon } from "@layerswap/ui-kit/internal";
import { Selector, SelectorContent, SelectorTrigger, useSelectorState } from "@/components/Select/Selector/Index";
import { SelectItem } from "@/components/Select/Selector/SelectItem";
import NavigatableList, { NavigatableItem } from "@/components/NavigatableList";
import { useInitialSettings, useSettingsState } from "@/context/settings";
import { findEntryExchange, sortExchanges } from "@/helpers/manualSources";
import { Exchange } from "@/Models/Exchange";
import { SwapFormValues } from "../SwapFormValues";

const ANY_WALLET = "Any wallet";

/** Optional "From" row: naming an exchange limits the Send row to networks it can withdraw to. */
const FundingSourcePicker: FC<{ onChange: () => void }> = ({ onChange }) => {
    const { values, setValues } = useFormikContext<SwapFormValues>();
    const { fromExchange } = values;
    const { sourceExchanges } = useSettingsState();
    const initialSettings = useInitialSettings();

    const lockedExchange = initialSettings.lockFrom ? findEntryExchange(sourceExchanges, initialSettings) : undefined;
    const exchanges = useMemo(() => sortExchanges(sourceExchanges ?? []), [sourceExchanges]);

    if (!exchanges.length) return null;

    const handleSelect = (exchange: Exchange | undefined) => {
        if (exchange?.name === fromExchange?.name) return;
        onChange();
        setValues({ ...values, fromExchange: exchange }, true);
    };

    return (
        <div className="flex items-center gap-2">
            <span className="w-24 shrink-0 text-sm text-secondary-text tracking-wide">From</span>
            <div className="flex-1 min-w-0">
                <Selector>
                    <SelectorTrigger
                        disabled={!!lockedExchange}
                        aria-label={`Sending from: ${fromExchange?.display_name ?? ANY_WALLET}`}
                        className="bg-secondary-500 hover:bg-secondary-400/70 rounded-xl px-4 py-3 transition-colors"
                    >
                        <span className="flex grow items-center text-left min-w-0">
                            <FundingSourceLogo exchange={fromExchange} />
                            <span className="ml-2 grow truncate text-base leading-5 font-medium text-primary-text">
                                {fromExchange?.display_name ?? ANY_WALLET}
                            </span>
                            <span className="ml-auto px-2 pointer-events-none">
                                <ChevronDown className="h-4 w-4 text-secondary-text" aria-hidden="true" />
                            </span>
                        </span>
                    </SelectorTrigger>
                    <SelectorContent isLoading={false}>
                        {({ closeModal }) => (
                            <FundingSourceList
                                exchanges={exchanges}
                                onSelect={exchange => { handleSelect(exchange); closeModal(); }}
                            />
                        )}
                    </SelectorContent>
                </Selector>
            </div>
        </div>
    );
};

const FundingSourceLogo: FC<{ exchange: Exchange | undefined }> = ({ exchange }) => exchange ? (
    <ImageWithFallback
        src={exchange.logo}
        alt=""
        height="28"
        width="28"
        loading="eager"
        className="h-7 w-7 shrink-0 rounded-md object-contain"
    />
) : (
    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-secondary-400">
        <WalletIcon className="h-4 w-4 text-secondary-text" strokeWidth={2} />
    </span>
);

type FundingSourceListProps = {
    exchanges: Exchange[];
    onSelect: (exchange: Exchange | undefined) => void;
}

const FundingSourceList: FC<FundingSourceListProps> = ({ exchanges, onSelect }) => {
    const { shouldFocus } = useSelectorState();
    const [searchQuery, setSearchQuery] = useState("");

    const options = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        return [undefined, ...exchanges].filter(e => (e?.display_name ?? ANY_WALLET).toLowerCase().includes(query));
    }, [exchanges, searchQuery]);

    return (
        <div className="overflow-y-auto flex flex-col h-full z-40 openpicker">
            <SearchComponent searchQuery={searchQuery} setSearchQuery={setSearchQuery} isOpen={shouldFocus} />
            <NavigatableList enabled={shouldFocus} onReset={searchQuery ? () => { } : undefined}>
                <div className="select-text in-has-[.hide-main-scrollbar]:overflow-y-hidden overflow-y-auto overflow-x-hidden styled-scroll pr-3 h-full">
                    {options.map((exchange, index) => (
                        <div className="py-1 box-border" key={exchange?.name ?? ANY_WALLET}>
                            <NavigatableItem
                                index={index}
                                onClick={() => onSelect(exchange)}
                                className="cursor-pointer rounded-xl outline-none disabled:cursor-not-allowed relative"
                            >
                                {({ isFocused }) => (
                                    <div className={clsx("rounded-xl", isFocused ? "bg-secondary-400" : "bg-secondary-500 hover:bg-secondary-400")}>
                                        <SelectItem>
                                            <FundingSourceLogo exchange={exchange} />
                                            <SelectItem.Title className="py-3!">{exchange?.display_name ?? ANY_WALLET}</SelectItem.Title>
                                        </SelectItem>
                                    </div>
                                )}
                            </NavigatableItem>
                        </div>
                    ))}
                </div>
            </NavigatableList>
        </div>
    );
};

export default FundingSourcePicker;
