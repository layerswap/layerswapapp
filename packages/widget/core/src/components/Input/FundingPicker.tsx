import { FC, useMemo, useState } from "react";
import { useFormikContext } from "formik";
import { ChevronDown, QrCode } from "lucide-react";
import clsx from "clsx";
import { ImageWithFallback, SearchComponent, WalletIcon } from "@layerswap/ui-kit/internal";
import { Selector, SelectorContent, useSelectorState } from "@/components/Select/Selector/Index";
import { SelectItem } from "@/components/Select/Selector/SelectItem";
import NavigatableList, { NavigatableItem } from "@/components/NavigatableList";
import { useInitialSettings, useSettingsState } from "@/context/settings";
import { findEntryExchange, sortExchanges } from "@/helpers/manualSources";
import { manualTransferAvailable } from "@/helpers/manualTransferAvailable";
import useWallet from "@/hooks/useWallet";
import useWindowDimensions from "@/hooks/useWindowDimensions";
import { Exchange } from "@/Models/Exchange";
import { SwapFormValues } from "@/components/Pages/Swap/Form/SwapFormValues";

export type FundingOption = {
    id: string;
    label: string;
    depositMethod: 'wallet' | 'deposit_address';
    exchange?: Exchange;
}

const WALLET: FundingOption = { id: 'wallet', label: 'Wallet', depositMethod: 'wallet' };
const MANUAL: FundingOption = { id: 'manual', label: 'Transfer manually', depositMethod: 'deposit_address' };

const toOption = (exchange: Exchange): FundingOption => ({ id: exchange.name, label: exchange.display_name, depositMethod: 'deposit_address', exchange });

/** Every way to fund the swap, and the one the form currently uses. */
export function useFundingOptions(onChange?: () => void) {
    const { values, setValues } = useFormikContext<SwapFormValues>();
    const { from, fromExchange, depositMethod } = values;
    const { sourceExchanges } = useSettingsState();
    const initialSettings = useInitialSettings();
    const { provider } = useWallet(from, 'withdrawal');

    const isManual = depositMethod === 'deposit_address';
    const isManualLocked = initialSettings.hideDepositMethod && initialSettings.depositMethod === 'deposit_address';
    const canUseWallet = !isManual || (!isManualLocked && (!from || (!!provider && !!from.deposit_methods?.includes('wallet'))));
    const canTransferManually = isManual || manualTransferAvailable(values, initialSettings);
    const isLocked = !!initialSettings.lockFrom && !!findEntryExchange(sourceExchanges, initialSettings);

    const options = useMemo(() => [
        ...(canUseWallet ? [WALLET] : []),
        ...(canTransferManually ? [MANUAL, ...sortExchanges(sourceExchanges ?? []).map(toOption)] : []),
    ], [canUseWallet, canTransferManually, sourceExchanges]);

    const selected = !isManual ? WALLET : fromExchange ? toOption(fromExchange) : MANUAL;

    const select = (option: FundingOption) => {
        if (option.id === selected.id) return;
        onChange?.();
        setValues({ ...values, depositMethod: option.depositMethod, fromExchange: option.exchange }, true);
    };

    return { options, selected, select, isLocked };
}

/** Compact trigger for the Send card. */
export const FundingPill: FC = () => {
    const { options, selected, select, isLocked } = useFundingOptions();
    if (options.length < 2) return null;

    return (
        <FundingPicker options={options} onSelect={select}>
            {open => (
                <button
                    type="button"
                    onClick={open}
                    disabled={isLocked}
                    aria-label={`Sending from: ${selected.label}`}
                    data-attr="select-funding"
                    className="flex items-center space-x-1 text-sm rounded-lg py-1 px-2 bg-secondary-400 hover:bg-secondary-300 text-secondary-text outline-hidden"
                >
                    <WalletIcon className="w-4 h-4" strokeWidth={2} />
                    <span>{selected.label}</span>
                    <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </button>
            )}
        </FundingPicker>
    );
};

type FundingPickerProps = {
    options: FundingOption[];
    onSelect: (option: FundingOption) => void;
    children: (open: () => void) => React.ReactNode;
}

export const FundingPicker: FC<FundingPickerProps> = ({ options, onSelect, children }) => (
    <Selector>
        <FundingTrigger>{children}</FundingTrigger>
        <SelectorContent isLoading={false}>
            {({ closeModal }) => (
                <FundingList options={options} onSelect={option => { onSelect(option); closeModal(); }} />
            )}
        </SelectorContent>
    </Selector>
);

const FundingTrigger: FC<Pick<FundingPickerProps, 'children'>> = ({ children }) => {
    const { setIsOpen, setShouldFocus } = useSelectorState();
    const { isDesktop } = useWindowDimensions();
    return <>{children(() => { setIsOpen(true); setShouldFocus(!!isDesktop); })}</>;
};

export const FundingLogo: FC<{ option: FundingOption }> = ({ option }) => {
    if (option.exchange) {
        return (
            <ImageWithFallback
                src={option.exchange.logo}
                alt=""
                height="28"
                width="28"
                loading="eager"
                className="h-7 w-7 shrink-0 rounded-md object-contain"
            />
        );
    }
    return (
        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-secondary-400 text-secondary-text">
            {option.depositMethod === 'wallet'
                ? <WalletIcon className="h-4 w-4" strokeWidth={2} />
                : <QrCode className="h-4 w-4" aria-hidden="true" />}
        </span>
    );
};

const FundingList: FC<Omit<FundingPickerProps, 'children'>> = ({ options, onSelect }) => {
    const { shouldFocus } = useSelectorState();
    const [searchQuery, setSearchQuery] = useState("");
    const query = searchQuery.trim().toLowerCase();
    const filtered = options.filter(option => option.label.toLowerCase().includes(query));

    return (
        <div className="overflow-y-auto flex flex-col h-full z-40 openpicker">
            <SearchComponent searchQuery={searchQuery} setSearchQuery={setSearchQuery} isOpen={shouldFocus} />
            <NavigatableList enabled={shouldFocus} onReset={searchQuery ? () => { } : undefined}>
                <div className="select-text in-has-[.hide-main-scrollbar]:overflow-y-hidden overflow-y-auto overflow-x-hidden styled-scroll pr-3 h-full">
                    {filtered.map((option, index) => (
                        <div className="py-1 box-border" key={option.id}>
                            <NavigatableItem
                                index={index}
                                onClick={() => onSelect(option)}
                                className="cursor-pointer rounded-xl outline-none disabled:cursor-not-allowed relative"
                            >
                                {({ isFocused }) => (
                                    <div className={clsx("rounded-xl", isFocused ? "bg-secondary-400" : "bg-secondary-500 hover:bg-secondary-400")}>
                                        <SelectItem>
                                            <FundingLogo option={option} />
                                            <SelectItem.Title className="py-3!">{option.label}</SelectItem.Title>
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
