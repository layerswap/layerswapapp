import { useLocalization } from "@layerswap/ui-kit/localization"
import { formatUsdFee, localizeAmount } from "@/components/utils/localizeAmount"
import ToggleButton from '@/components/Buttons/toggleButton';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@layerswap/ui-kit/internal';
import GaslessBadge from '../GaslessBadge';
import { RowWrapper } from '../../../Withdraw/Presentation/QuoteEstimateRows';

export type GasFeePresentation = {
    gasFeeInUsd?: number | null;
    gas?: number;
    gasCurrencyName?: string;
    isGasLoading?: boolean;
    isGaslessCapable?: boolean;
    gaslessEnabled?: boolean;
};

export function GasFeeView({
    gasFeeInUsd,
    gas,
    gasCurrencyName,
    isGasLoading,
    isGaslessCapable,
    gaslessEnabled = false,
    setGaslessEnabled = () => {},
}: GasFeePresentation & { setGaslessEnabled?: (value: boolean) => void }) {
    const { t, locale } = useLocalization();
    const isGaslessActive = isGaslessCapable && gaslessEnabled;
    const displayGasFeeInUsd = formatUsdFee(gasFeeInUsd, locale);
    const gaslessToggleHint = gaslessEnabled
        ? t("Turn off to send a standard transaction and pay the network fee yourself.")
        : t("Turn on to include gas in the quote. You won’t pay for gas separately.");

    // A fresh estimate clears the fee; keep the row visible with its loading bar.
    if (!isGasLoading && !isGaslessCapable && !gasFeeInUsd) {
        return null;
    }

    return (
        <RowWrapper title={t("Gas Fee")}>
            <div className="flex items-center gap-2">
                {isGasLoading ? (
                    <LoadingBar />
                ) : isGaslessActive ? (
                    <GaslessBadge />
                ) : (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <div className="flex items-center gap-2 text-sm ml-1 font-small">
                                <span>{displayGasFeeInUsd ?? '-'}</span>
                            </div>
                        </TooltipTrigger>
                        <TooltipContent className="bg-secondary-300! border-secondary-300! text-primary-text! max-w-52">
                            <span>{gas ? localizeAmount(gas, locale) : '-'} </span>
                            <span>{gas ? gasCurrencyName : ''}</span>
                        </TooltipContent>
                    </Tooltip>
                )}
                {isGaslessCapable && (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <div>
                                <ToggleButton
                                    value={gaslessEnabled}
                                    onChange={setGaslessEnabled}
                                    ariaLabel={t("Gasless transfer")}
                                />
                            </div>
                        </TooltipTrigger>
                        <TooltipContent className="bg-secondary-300! border-secondary-300! text-primary-text! max-w-52">
                            <span>{gaslessToggleHint}</span>
                        </TooltipContent>
                    </Tooltip>
                )}
            </div>
        </RowWrapper>
    );
}

const LoadingBar = () => (
    <div className="h-2.5 w-16 inline-flex bg-gray-500 rounded-xs animate-pulse" />
);
