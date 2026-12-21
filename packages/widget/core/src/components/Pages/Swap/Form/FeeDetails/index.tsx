import { baseUnitsToNumber, tryParseUnits } from '@layerswap/utils';
import { useSelectedAccount } from '@/context/swapAccounts';
import { isGaslessCapableRoute } from '@/helpers/gasless';
import { resolveTokenUsdPrice } from '@/helpers/tokenHelper';
import useWallet from '@/hooks/useWallet';
import { QuoteReward, SwapQuote } from '@/lib/apiClients/layerSwapApiClient';
import useSWRGas from '@/lib/gases/useSWRGas';
import useSWRNftBalance from '@/lib/nft/useSWRNftBalance';
import { useGaslessPreferenceStore } from '@/stores/gaslessPreferenceStore';
import { Network } from '@layerswap/widget-types';
import { FC, useState } from 'react';
import { ManualQuoteView } from '../../Withdraw/Presentation/ManualQuoteView';
import { QuoteDetailsSummary } from '../../Withdraw/Presentation/QuoteDetailsSummary';
import type { ReviewGasEstimate } from '../../Withdraw/Withdraw';
import { SwapFormValues } from '../SwapFormValues';
import { DetailedEstimates } from './SwapQuote/DetailedEstimates';

export interface SwapValues extends Omit<SwapFormValues, 'from' | 'to'> {
    from?: Network;
    to?: Network;
    /** Review uses the action's estimate even while it is pending. */
    gasEstimate?: ReviewGasEstimate;
}

export interface QuoteComponentProps {
    quote: SwapQuote | undefined;
    isQuoteLoading?: boolean;
    swapValues: SwapValues;
    destination?: Network;
    destinationAddress?: string;
    reward?: QuoteReward | undefined;
    variant?: 'extended' | 'base';
    triggerClassnames?: string;
}

export default function QuoteDetails({
    swapValues: values,
    quote,
    isQuoteLoading,
    reward,
    variant = 'extended',
    triggerClassnames,
}: QuoteComponentProps) {
    const {
        toAsset,
        fromAsset: fromCurrency,
        destination_address,
    } = values || {};
    const [isAccordionOpen, setIsAccordionOpen] = useState<boolean>(false);

    return (
        <ManualQuoteView
            available={!!quote}
            isAccordionOpen={isAccordionOpen}
            setIsAccordionOpen={setIsAccordionOpen}
            isQuoteLoading={isQuoteLoading}
            triggerClassnames={triggerClassnames}
            detailsButton={
                <DetailsButton
                    quote={quote}
                    isQuoteLoading={isQuoteLoading}
                    swapValues={values}
                    destination={values.to}
                    destinationAddress={destination_address}
                    reward={reward}
                />
            }
            details={
                (quote || isQuoteLoading) &&
                fromCurrency &&
                toAsset && (
                    <DetailedEstimates
                        swapValues={values}
                        quote={quote}
                        variant={variant}
                        reward={reward}
                    />
                )
            }
        />
    );
}

export const DetailsButton: FC<QuoteComponentProps & { enabled?: boolean }> = ({
    quote,
    reward,
    isQuoteLoading,
    swapValues: values,
    destination,
    destinationAddress,
    enabled = true,
}) => {
    const isCEX = !!values.fromExchange;
    const sourceAccountNetwork = !isCEX ? values.from : undefined;
    const selectedSourceAccount = useSelectedAccount(
        'from',
        sourceAccountNetwork?.name,
    );
    const { wallets } = useWallet(quote?.source_network, 'withdrawal');
    const wallet = wallets.find((w) => w.id === selectedSourceAccount?.id);
    const draftAmount = !values.gasEstimate && values.fromAsset
        ? tryParseUnits(values.amount, values.fromAsset.decimals, 'exact')
        : undefined;
    const draftGas = useSWRGas(
        selectedSourceAccount?.address,
        values.from,
        values.fromAsset,
        draftAmount,
        wallet,
        { enabled: enabled && !values.gasEstimate, keepPreviousData: true },
    );
    const { gasData, isGasLoading } = values.gasEstimate ?? draftGas;
    const gasTokenPriceInUsd = resolveTokenUsdPrice(gasData?.token, quote);
    const gasFeeInUsd =
        gasData && gasTokenPriceInUsd ? baseUnitsToNumber(gasData.gas, gasData.token.decimals) * gasTokenPriceInUsd : null;
    const averageCompletionTime = quote?.avg_completion_time;

    const gaslessEnabled = useGaslessPreferenceStore((s) => s.gaslessEnabled);
    const sourceIsSupported = !!wallet?.asSourceSupportedNetworks?.some(
        (n) => n === values.from?.name,
    );
    const isGaslessCapable = isGaslessCapableRoute({
        depositMethod: values.depositMethod,
        supportsGaslessDeposit: values.fromAsset?.supports_gasless_deposit,
        sourceTokenContract: values.fromAsset?.contract,
        gaslessStandard: values.fromAsset?.gasless_standard,
        sourceIsSupported,
        sourceAddress: selectedSourceAccount?.address,
    });
    const isGasless = values.gasEstimate?.isGasless ?? (isGaslessCapable && gaslessEnabled);

    const shouldCheckNFT =
        reward?.campaign_type === 'for_nft_holders' &&
        reward?.nft_contract_address;
    const {
        balance: nftBalance,
        isLoading,
        error,
    } = useSWRNftBalance(
        destinationAddress || '',
        destination,
        reward?.nft_contract_address || '',
        { enabled: enabled && !!shouldCheckNFT },
    );

    return (
        <QuoteDetailsSummary
            gasFeeInUsd={gasFeeInUsd}
            isGasless={isGasless}
            isQuoteLoading={isQuoteLoading}
            isGasLoading={isGasLoading}
            isExchange={!!values.fromExchange}
            averageCompletionTime={averageCompletionTime}
            reward={reward}
            showReward={
                !shouldCheckNFT ||
                (!isLoading &&
                    !error &&
                    nftBalance !== undefined &&
                    nftBalance > 0)
            }
        />
    );
};
