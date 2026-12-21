import { QuoteReward, SwapQuote } from '@/lib/apiClients/layerSwapApiClient';
import useSWRNftBalance from '@/lib/nft/useSWRNftBalance';
import { Network } from '@layerswap/widget-types';
import { FC, useState } from 'react';
import { ManualQuoteView } from '../../Withdraw/Presentation/ManualQuoteView';
import { QuoteDetailsSummary } from '../../Withdraw/Presentation/QuoteDetailsSummary';
import type { ReviewGasEstimate } from '../../Withdraw/Withdraw';
import { SwapFormValues } from '../SwapFormValues';
import { DetailedEstimates, useQuoteGas } from './SwapQuote/DetailedEstimates';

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
    const { gasFeeInUsd, isGasLoading, isGasless } = useQuoteGas(values, quote, enabled);
    const averageCompletionTime = quote?.avg_completion_time;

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
