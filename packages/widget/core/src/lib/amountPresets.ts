import { NetworkType, type GasWithToken, type NetworkRoute, type Token, type TokenBalance } from '@layerswap/widget-types'
import { resolveMaxAllowedAmount } from '@/components/Input/Amount/helpers'
import { formatUnits, isTestnetApi, maxBigInt, minBigInt, tryParseUnits } from '@layerswap/utils'
import { resolveGasBalanceBudget } from '@/lib/gases/resolveGasBalanceBudget'

export type AmountPreset = 'min' | 'half' | 'max'
// Quick fills keep the chosen token amount fixed, including in USD display mode.
export type AmountMode = 'manual' | 'fixed' | AmountPreset

export function isWalletAmountFlow(values: { depositMethod?: string; fromExchange?: unknown }): boolean {
    return values.depositMethod === 'wallet' && !values.fromExchange
}

export function isAmountPreset(mode: string | undefined): mode is AmountPreset {
    return mode === 'min' || mode === 'half' || mode === 'max'
}

/** Bundled adapter capability gaps, not a fallback for transient RPC failures.
 * These routes retain quick fills until balance/fee estimation is supported. */
export function supportsLiveAmountPreset(network: NetworkRoute, token: Token): boolean {
    if (network.type === NetworkType.Paradex) return false
    return !(network.type === NetworkType.TON && !isTestnetApi()
        && token.symbol === network.token?.symbol)
}

export function amountPresetSource(network?: string, token?: string, accountId?: string, address?: string): string {
    return JSON.stringify([network, token, accountId, address])
}

export class AmountPresetChangedError extends Error {
    constructor() {
        super('Your balance, network fee, or route limits changed. Review the updated amount and quote, then continue.')
        this.name = 'AmountPresetChangedError'
    }
}

export class AmountPresetUnavailableError extends Error {
    constructor(message: string, public amount?: string) {
        super(message)
        this.name = 'AmountPresetUnavailableError'
    }
}

export function presetUnits(mode: AmountPreset, spendable: bigint, minimum: bigint): bigint {
    if (mode === 'min') return minimum
    return mode === 'half' ? spendable / 2n : spendable
}

/** Estimate the preset at its actual transfer amount, then verify affordability.
 * The gas buffer absorbs small RPC movements; large changes have bounded retries. */
export async function calculatePresetAmount({ network, token, balance, limit, minimum = 0n, mode = 'max', probeAmount, preserveAmount = false, estimateGas }: {
    network: NetworkRoute
    token: Token
    balance: TokenBalance | undefined
    limit: bigint | undefined
    minimum?: bigint
    mode?: AmountPreset
    probeAmount?: string
    /** At confirmation, keep the reviewed amount if it still fits this preset's bounds. */
    preserveAmount?: boolean
    estimateGas: (amount: bigint) => Promise<GasWithToken | undefined>
}): Promise<string> {
    const available = balance?.amount
    if (balance?.error || available === undefined || available < 0n)
        throw new Error('Could not refresh your balance. Try again.')
    if (limit === undefined || limit < 0n || (mode === 'min' && minimum <= 0n))
        throw new AmountPresetUnavailableError('Route limits unavailable')
    const toText = (units: bigint) => formatUnits(units, token.decimals)
    const upperBound = minBigInt(available, limit)
    const insufficientBalanceMessage = `Insufficient ${token.symbol} balance`
    if (mode === 'min' && minimum > limit)
        throw new AmountPresetUnavailableError('Route limits unavailable', toText(minimum))
    if (upperBound === 0n) {
        if (mode === 'min') throw new AmountPresetUnavailableError(insufficientBalanceMessage, toText(minimum))
        return '0'
    }

    const probe = tryParseUnits(probeAmount, token.decimals) ?? 0n
    let candidate = mode === 'min'
        ? (preserveAmount && probe >= minimum && probe <= upperBound ? probe : minimum)
        : minBigInt(probe > 0n ? probe : upperBound, upperBound)
    for (let attempt = 0; attempt < 4; attempt++) {
        const gas = await estimateGas(candidate)
        const payable = resolveMaxAllowedAmount({
            fromCurrency: token, native_currency: gas?.token ?? network.token,
            walletBalance: balance, limitsMaxAmount: limit,
            gasAmount: gas?.maxFee ?? gas?.requiredFee ?? gas?.gas, gasReserve: gas?.reserve, depositMethod: 'wallet',
        })
        if (payable === undefined) throw new Error('Could not estimate the network fee. Try again.')
        const target = presetUnits(mode, payable, minimum)
        const feeToken = gas?.token ?? network.token
        const paysFeeInSource = !feeToken || feeToken.symbol === token.symbol
        const requiredFee = paysFeeInSource ? resolveGasBalanceBudget(gas) : 0n
        const affordable = candidate + requiredFee <= available
        const withinPreset = affordable && candidate <= (mode === 'min' ? payable : target)
            && (mode !== 'min' || candidate >= minimum)
        const coversSigningCap = mode === 'max' && network.type === NetworkType.Starknet && paysFeeInSource
            && gas?.maxFee != null && candidate + gas.maxFee + (gas.reserve ?? 0n) <= available
        if (preserveAmount && candidate === probe && (withinPreset || coversSigningCap)) return toText(candidate)
        if (mode === 'min' && target > payable)
            throw new AmountPresetUnavailableError(available >= target && paysFeeInSource
                ? `Not enough ${feeToken?.symbol ?? token.symbol} for network fees`
                : insufficientBalanceMessage, toText(minimum))
        if (target === 0n) return '0'
        // First establish the preset from the buffered spendable balance. Later
        // reads verify it instead of requiring exactly identical fee estimates.
        const canIncrease = mode === 'max' && gas?.requiredFee !== undefined && target > candidate
        if (affordable && (target === candidate || (mode !== 'min' && withinPreset && attempt > 0 && !canIncrease)))
            return toText(candidate)
        // Small fee increases can otherwise consume every retry: the previous
        // target sits exactly at the buffered limit. Leave another fee margin
        // when that happens, then verify the reduced amount on the next read.
        // Account reserves stay separate and are never multiplied.
        const maximumFee = gas?.maxFee ?? gas?.requiredFee ?? gas?.gas ?? 0n
        const feeMargin = paysFeeInSource ? resolveGasBalanceBudget({ gas: maximumFee }) - maximumFee : 0n
        const presetShare = mode === 'half' ? 2n : 1n
        const smallFeeIncrease = attempt > 0 && mode !== 'min'
            && candidate > target && (candidate - target) * presetShare <= feeMargin
        const cushionedTarget = presetUnits(mode, maxBigInt(0n, payable - feeMargin), minimum)
        // Extra headroom must not push an otherwise valid transfer below minimum.
        candidate = smallFeeIncrease ? maxBigInt(minBigInt(target, minimum), cushionedTarget) : target
    }
    throw new Error('Network fees are changing. Wait a moment and try again.')
}
