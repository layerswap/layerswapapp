import { maxBigInt, mulDivUp } from '@layerswap/utils'
import type { GasWithToken } from '@layerswap/widget-types'

const GAS_FEE_MARGIN_PERCENT = 2n

// A Bitcoin transfer may absorb unspendable change. Only buffer the fee needed
// for the new amount, but cover the full cost when checking the current one.
export function getFeeEstimate(gas: Pick<GasWithToken, 'gas' | 'maxFee' | 'requiredFee'>) {
    const fee = gas.maxFee ?? gas.requiredFee ?? gas.gas
    const margin = mulDivUp(fee, GAS_FEE_MARGIN_PERCENT, 100n)
    return { transactionFee: gas.maxFee ?? gas.gas, bufferedFee: fee + margin, margin }
}

/** Balance needed to cover the current transaction and the account reserve. */
export const resolveGasBalanceBudget = (gasData?: Pick<GasWithToken, 'gas' | 'maxFee' | 'requiredFee' | 'reserve'>): bigint => {
    if (!gasData) return 0n

    const { bufferedFee } = getFeeEstimate(gasData)
    return maxBigInt(gasData.gas, bufferedFee) + (gasData.reserve ?? 0n)
}
