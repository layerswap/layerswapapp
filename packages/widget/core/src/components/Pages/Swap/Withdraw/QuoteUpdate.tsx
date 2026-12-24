import { wantsFrontendSwap } from '@/helpers/swapFlow';
import { formatUnits, tryParseUnits } from '@layerswap/utils';
import { useAsyncModal } from '@/context/asyncModal';
import { getLimits, validDestinationAddress } from '@/hooks/useFee';
import { SwapFormValues } from '../Form/SwapFormValues';
import { QuoteUpdated } from './Presentation/QuoteUpdatedView';
export { QuoteUpdated } from './Presentation/QuoteUpdatedView';

/**
 * Unified handler to fetch limits, detect quote/limit changes, confirm with user, and adjust amount.
 */
export async function handleLimitsUpdate(params: {
    swapValues: SwapFormValues;
    useGasless: boolean;
    network?: { display_name: string };
    token?: { asset: string };
    getConfirmation: ReturnType<typeof useAsyncModal>['getConfirmation'];
}): Promise<void> {
    const { swapValues, network, token } = params;
    const decimals = swapValues.fromAsset?.decimals;

    const { minAllowedAmount, maxAllowedAmount } = await getLimits({
        sourceNetwork: swapValues.from?.name,
        sourceToken: swapValues.fromAsset?.symbol,
        sourceDecimals: decimals,
        destinationNetwork: swapValues.to?.name,
        destinationToken: swapValues.toAsset?.symbol,
        useDepositAddress: swapValues.depositMethod == 'deposit_address',
        useGasless: params.useGasless,
        useFrontendSwap: wantsFrontendSwap({
            depositMethod: swapValues.depositMethod,
            sourceNetwork: swapValues.from?.name,
            destinationNetwork: swapValues.to?.name,
        }),
        refuel: params.swapValues.refuel,
        destinationAddress: validDestinationAddress(
            swapValues.destination_address,
            swapValues.to,
        ),
    });

    if (decimals === undefined) {
        return;
    }
    // Excess decimals still count against the limits.
    const floorAmount = tryParseUnits(swapValues.amount || '0', decimals);
    const ceilAmount = tryParseUnits(swapValues.amount || '0', decimals, 'up');
    if (floorAmount === undefined || ceilAmount === undefined) {
        return;
    }

    const belowMin =
        minAllowedAmount !== undefined && floorAmount < minAllowedAmount;
    const aboveMax =
        maxAllowedAmount !== undefined && ceilAmount > maxAllowedAmount;

    if (!belowMin && !aboveMax) {
        return;
    }

    const limit = formatUnits(belowMin ? minAllowedAmount! : maxAllowedAmount!, decimals);

    const confirmed = await params.getConfirmation({
        content: (
            <QuoteUpdated
                limit={limit}
                isBelowMin={belowMin}
                network={network?.display_name}
                token={token?.asset}
            />
        ),
        submitText: 'Continue',
        dismissText: 'Cancel',
    });

    if (!confirmed) {
        throw new Error('User cancelled the operation.');
    }

    swapValues.amount = limit;
}
