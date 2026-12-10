import type { GasWithToken } from '@layerswap/widget-types'

const GAS_FEE_SAFETY_MULTIPLIER = 1.02

/**
 * Amount of the native token that must not be included in a MAX transfer.
 * Fee volatility and protocol-level account reserves are deliberately modeled
 * separately, so a reserve is never inflated as if it were a gas estimate.
 */
export const resolveGasBalanceBudget = (
    gasData?: Pick<GasWithToken, 'gas' | 'maxFee' | 'requiredFee' | 'reserve'>,
    purpose: 'preset' | 'confirmation' = 'preset',
) => {
    if (!gasData) return 0

    const feeToBuffer = gasData.maxFee ?? gasData.requiredFee ?? gasData.gas
    // Max sets aside headroom so a reviewed amount can absorb changes to a known signing cap.
    const multiplier = purpose === 'confirmation' && gasData.maxFee != null ? 1 : GAS_FEE_SAFETY_MULTIPLIER
    return Math.max(gasData.gas, feeToBuffer * multiplier) + (gasData.reserve ?? 0)
}
