import { useMemo } from "react";
import { Network, Token } from "@layerswap/widget-types";
import { useQuoteData, validDestinationAddress } from "@/hooks/useFee";

type FeeEstimateArgs = {
    amount: string | undefined;
    sourceNetwork: Network | undefined;
    sourceToken: Token | undefined;
    destinationNetwork: Network | undefined;
    destinationToken: Token | undefined;
    destinationAddress: string | undefined;
    refuel: boolean;
}

/** Quotes a manual transfer of `amount`. Display only: the amount never reaches the swap. */
export function useFeeEstimate({ amount, sourceNetwork, sourceToken, destinationNetwork, destinationToken, destinationAddress, refuel }: FeeEstimateArgs) {
    const validatedDestinationAddress = useMemo(
        () => validDestinationAddress(destinationAddress, destinationNetwork),
        [destinationAddress, destinationNetwork],
    );

    const { quote, isQuoteLoading, isDebouncing } = useQuoteData(
        {
            from: sourceNetwork?.name,
            to: destinationNetwork?.name,
            fromCurrency: sourceToken?.symbol,
            toCurrency: destinationToken?.symbol,
            amount,
            refuel,
            depositMethod: 'deposit_address',
            destinationAddress: validatedDestinationAddress,
        },
        { skipLimits: true },
    );

    const hasAmount = !!amount && Number(amount) > 0;
    return {
        receiveAmount: hasAmount ? quote?.quote?.receive_amount : undefined,
        isLoading: hasAmount && (isQuoteLoading || isDebouncing),
    };
}

/** Keeps digits and a single decimal separator. */
export function sanitizeAmount(raw: string): string {
    let v = raw.replace(',', '.').replace(/[^0-9.]/g, '');
    const firstDot = v.indexOf('.');
    if (firstDot !== -1) {
        v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, '');
    }
    return v;
}
