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
    gas?: string;
    gasCurrencyName?: string;
    isGasLoading?: boolean;
    isPreliminary?: boolean;
    isGasless?: boolean;
    isGaslessCapable?: boolean;
    gaslessEnabled?: boolean;
};

export function GasFeeView({
    gasFeeInUsd,
    gas,
    gasCurrencyName,
    isGasLoading,
    isPreliminary,
    isGaslessCapable,
    gaslessEnabled = false,
    isGasless = isGaslessCapable && gaslessEnabled,
    setGaslessEnabled = () => {},
}: GasFeePresentation & { setGaslessEnabled?: (value: boolean) => void }) {
    const displayGasFeeInUsd =
        gasFeeInUsd != null
            ? gasFeeInUsd < 0.01
                ? '<$0.01'
                : `$${gasFeeInUsd.toFixed(2)}`
            : null;
    const gaslessToggleHint = gaslessEnabled
        ? 'Turn off gasless for new swaps to pay the network fee yourself.'
        : 'Turn on gasless for new swaps to have the network fee covered.';

    // A fresh estimate clears the fee; keep the row visible with its loading bar.
    if (!isGasLoading && !isGasless && !isGaslessCapable && !gasFeeInUsd) {
        return null;
    }

    return (
        <RowWrapper title={isPreliminary && !isGasless ? 'Estimated gas fee' : 'Gas Fee'}>
            <div className="flex items-center gap-2">
                {isGasless ? (
                    <GaslessBadge />
                ) : isGasLoading ? (
                    <LoadingBar />
                ) : (
                    <Tooltip>
                        <TooltipTrigger asChild>
                            <div className="flex items-center gap-2 text-sm ml-1 font-small">
                                <span>{displayGasFeeInUsd ?? '-'}</span>
                            </div>
                        </TooltipTrigger>
                        <TooltipContent className="bg-secondary-300! border-secondary-300! text-primary-text! max-w-52">
                            <span>{gas || '-'} </span>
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
                                    ariaLabel={isGasless === gaslessEnabled ? 'Gasless transfer' : 'Gasless preference for new swaps'}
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
