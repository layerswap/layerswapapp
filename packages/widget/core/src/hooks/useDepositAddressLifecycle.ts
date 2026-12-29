import { useCallback, useMemo } from 'react'
import { SwapLifecycleStep } from '@layerswap/widget-types'
import { useCallbacks } from '@/context/callbackProvider'
import { useSwapDataState } from '@/context/swap'
import { lifecycleContextFromSwap } from '@/lib/swapLifecycle'
import { type ObservedLifecycleEvent, useLifecycleObservation } from '@/hooks/useLifecycleObservation'

/** Reports a deposit address becoming ready to fund, and returns the copy reporter for the same swap. */
export function useDepositAddressLifecycle(path: string, awaitingDeposit: boolean) {
    const { swapBasicData, swapDetails } = useSwapDataState()
    const { onSwapLifecycle } = useCallbacks()

    const context = useMemo(
        () => swapBasicData ? lifecycleContextFromSwap(swapBasicData, swapDetails) : undefined,
        [
            swapBasicData?.destination_address,
            swapBasicData?.destination_network?.name,
            swapBasicData?.destination_token?.symbol,
            swapBasicData?.requested_amount,
            swapBasicData?.source_network?.name,
            swapBasicData?.source_token?.symbol,
            swapBasicData?.use_deposit_address,
            swapDetails?.id,
            swapDetails?.source_address,
        ],
    )

    const awaitingEvent: ObservedLifecycleEvent | undefined = awaitingDeposit ? {
        step: SwapLifecycleStep.AwaitingUserDeposit,
        stage: 'input_transfer',
        outcome: 'pending',
        path,
        action: 'manual_deposit',
    } : undefined
    // A source address arriving later enriches the report but never repeats it.
    useLifecycleObservation(awaitingEvent, context)

    return useCallback(() => onSwapLifecycle({
        step: SwapLifecycleStep.DepositAddressCopied,
        stage: 'input_transfer',
        outcome: 'pending',
        path,
        action: 'copy_deposit_address',
        ...context,
    }), [onSwapLifecycle, path, context])
}
