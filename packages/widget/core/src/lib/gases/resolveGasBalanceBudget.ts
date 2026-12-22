import { maxBigInt, mulDivUp } from '@layerswap/utils'
import type { GasWithToken } from '@layerswap/widget-types'

const GAS_FEE_SAFETY_PERCENT = 102n

/**
 * Amount of the native token that must not be included in a MAX transfer.
 * Fee volatility and protocol-level account reserves are deliberately modeled
 * separately, so a reserve is never inflated as if it were a gas estimate.
 */
export const resolveGasBalanceBudget = (gasData?: Pick<GasWithToken, 'gas' | 'maxFee' | 'requiredFee' | 'reserve'>): bigint => {
    if (!gasData) return 0n

    const feeToBuffer = gasData.maxFee ?? gasData.requiredFee ?? gasData.gas
    return maxBigInt(gasData.gas, mulDivUp(feeToBuffer, GAS_FEE_SAFETY_PERCENT, 100n)) + (gasData.reserve ?? 0n)
}
