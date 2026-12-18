import { wantsFrontendSwap } from '@/helpers/swapFlow';
import { formatUnits, parseUnits } from '@layerswap/utils';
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
    if (!swapValues.amount || swapValues.fromAsset?.decimals === undefined) {
        throw new Error('Missing deposit amount or token precision');
    }
    const decimals = swapValues.fromAsset.decimals;
    const floor = parseUnits(swapValues.amount, decimals, 'down');
    const ceiling = parseUnits(swapValues.amount, decimals, 'up');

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

    // A network switch can reduce token precision even inside the new limits.
    const belowMin = minAllowedAmount !== undefined && floor < minAllowedAmount;
    const aboveMax = maxAllowedAmount !== undefined && ceiling > maxAllowedAmount;
    if (!belowMin && !aboveMax && floor === ceiling) return;

    const adjusted = belowMin ? minAllowedAmount : aboveMax ? maxAllowedAmount : floor;
    if (adjusted === 0n) throw new Error('Deposit amount is below token precision');
    const limit = formatUnits(adjusted, decimals);

    const confirmed = await params.getConfirmation({
        content: (
            <QuoteUpdated
                limit={limit}
                isBelowMin={belowMin}
                isPrecisionAdjustment={!belowMin && !aboveMax}
                network={network?.display_name ?? swapValues.from?.name}
                token={token?.asset ?? swapValues.fromAsset.symbol}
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
