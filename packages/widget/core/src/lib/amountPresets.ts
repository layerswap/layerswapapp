import { NetworkType, type GasWithToken, type NetworkRoute, type Token, type TokenBalance } from '@layerswap/widget-types'
import { resolveMaxAllowedAmount } from '@/components/Input/Amount/helpers'
import { isTestnetApi, ceilToDecimals, truncateToDecimals, formatUnits, parseUnits } from '@layerswap/utils'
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

// Keep form/API amounts as plain decimals, including very small token balances.
function amountText(value: number, decimals: number): string {
    const truncated = truncateToDecimals(String(value), decimals)
    return /e/i.test(truncated) ? Number(truncated).toFixed(decimals).replace(/\.?0+$/, '') : truncated
}

export function resolvePresetAmount(mode: AmountPreset, spendable: number, minimum: number, decimals: number): string {
    return amountText(mode === 'min' ? ceilToDecimals(minimum, decimals) : spendable * (mode === 'half' ? 0.5 : 1), decimals)
}

/** Preserve decimal digits from the form, including partner-provided prefills. */
export function parsePresetInputUnits(amount: string, decimals: number): bigint {
    const draft = String(amount).trim()
    return parseUnits(/^(?:\d+\.?\d*|\.\d+)$/.test(draft) ? draft : Number(draft), decimals)
}

export function isPresetBelowMinimum(amount: string, minimum: number, decimals: number): boolean {
    return minimum > 0 && parseUnits(amount, decimals) < parseUnits(ceilToDecimals(minimum, decimals), decimals)
}

/** Cap a Starknet balance after reserving fees, before converting it to display units. */
export function exactSpendableUnits(balance: string, decimals: number, limit: number | undefined, fee: number): bigint {
    const spendable = BigInt(balance) - parseUnits(ceilToDecimals(fee, decimals), decimals)
    if (spendable <= 0n) return 0n
    if (limit == null || !Number.isFinite(limit)) return spendable
    const cap = parseUnits(Math.max(0, limit), decimals)
    return spendable < cap ? spendable : cap
}

/** Estimate the preset at its actual transfer amount, then verify affordability.
 * The gas buffer absorbs small RPC movements; large changes have bounded retries. */
export async function calculatePresetAmount({ network, token, balance, limit, minimum, mode = 'max', probeAmount, preserveAmount = false, estimateGas }: {
    network: NetworkRoute
    token: Token
    balance: TokenBalance | undefined
    limit: number | undefined
    minimum?: number
    mode?: AmountPreset
    probeAmount?: string
    /** At confirmation, keep the reviewed amount if it still fits this preset's bounds. */
    preserveAmount?: boolean
    estimateGas: (amount: number, amountInBaseUnits?: string) => Promise<GasWithToken | undefined>
}): Promise<string> {
    if (balance?.error || balance?.amount == null || !Number.isFinite(balance.amount) || balance.amount < 0)
        throw new Error('Could not refresh your balance. Try again.')
    if (limit == null || !Number.isFinite(limit) || limit < 0 || (mode === 'min' && (minimum == null || !Number.isFinite(minimum) || minimum <= 0)))
        throw new AmountPresetUnavailableError('Route limits unavailable')
    if (balance.amountInBaseUnits != null) {
        const decimals = token.decimals
        const upper = exactSpendableUnits(balance.amountInBaseUnits, decimals, limit, 0)
        const minText = resolvePresetAmount('min', 0, minimum ?? 0, decimals)
        const min = parseUnits(minText, decimals)
        if (mode === 'min' && min > parseUnits(limit, decimals))
            throw new AmountPresetUnavailableError('Route limits unavailable', minText)
        if (mode === 'min' && min > upper)
            throw new AmountPresetUnavailableError(`Insufficient ${token.symbol} balance`, minText)
        if (upper === 0n) return '0'

        const probe = probeAmount && Number.isFinite(Number(probeAmount)) && Number(probeAmount) > 0
            ? parsePresetInputUnits(probeAmount, decimals) : undefined
        let candidate = probe != null && probe <= upper ? probe : upper
        if (mode === 'min' && (!preserveAmount || probe !== candidate || candidate < min)) candidate = min

        const divisor = mode === 'half' ? 2n : 1n
        for (let attempt = 0; attempt < 4; attempt++) {
            const text = formatUnits(candidate, decimals)
            const gas = await estimateGas(Number(text), candidate.toString())
            const feeToken = gas?.token ?? network.token
            const paysFee = !feeToken || feeToken.symbol === token.symbol
            if (paysFee && (!gas || !Number.isFinite(gas.gas) || gas.gas < 0))
                throw new Error('Could not estimate the network fee. Try again.')
            const fee = paysFee ? resolveGasBalanceBudget(gas) : 0
            const maximum = exactSpendableUnits(balance.amountInBaseUnits, decimals, limit, fee) / divisor
            if (mode === 'min' && min > maximum)
                throw new AmountPresetUnavailableError(`Not enough ${feeToken?.symbol ?? token.symbol} for network fees`, minText)
            const target = mode === 'min' ? min : maximum
            if (target === 0n) return '0'
            if (candidate === target || (preserveAmount && candidate === probe && candidate <= maximum)) return text
            if (attempt > 0 && mode !== 'min' && candidate < target) return text

            // If the fee rises again on verification, leave another buffer down to the route minimum.
            const margin = paysFee && gas ? parseUnits(Math.max(0, fee - gas.gas - (gas.reserve ?? 0)), decimals) / divisor : 0n
            if (attempt > 0 && mode !== 'min' && target > min && candidate > target && candidate - target <= margin) {
                candidate = target - margin > min ? target - margin : min
            } else {
                candidate = target
            }
        }
        throw new Error('Network fees are changing. Wait a moment and try again.')
    }
    const upperBound = Math.min(balance.amount, limit)
    const insufficientBalanceMessage = `Insufficient ${token.symbol} balance`
    const minAmount = resolvePresetAmount('min', 0, minimum ?? 0, token.decimals)
    if (mode === 'min' && Number(minAmount) > limit)
        throw new AmountPresetUnavailableError('Route limits unavailable', minAmount)
    if (upperBound === 0) {
        if (mode === 'min') throw new AmountPresetUnavailableError(insufficientBalanceMessage, minAmount)
        return '0'
    }

    const probe = Number(probeAmount)
    const initialAmount = mode === 'min'
        ? (preserveAmount && probe >= Number(minAmount) && probe <= upperBound ? probe : Number(minAmount))
        : Math.min(Number.isFinite(probe) && probe > 0 ? probe : upperBound, upperBound)
    let candidate = Number(amountText(initialAmount, token.decimals))
    if (candidate === 0) return '0'
    for (let attempt = 0; attempt < 4; attempt++) {
        const gas = await estimateGas(candidate)
        const payable = resolveMaxAllowedAmount({
            fromCurrency: token, native_currency: gas?.token ?? network.token,
            walletBalance: balance, limitsMaxAmount: limit,
            gasAmount: gas?.maxFee ?? gas?.requiredFee ?? gas?.gas, gasReserve: gas?.reserve, depositMethod: 'wallet',
        })
        if (payable == null) throw new Error('Could not estimate the network fee. Try again.')
        const target = Number(resolvePresetAmount(mode, payable, minimum ?? 0, token.decimals))
        const feeToken = gas?.token ?? network.token
        const paysFeeInSource = !feeToken || feeToken.symbol === token.symbol
        const requiredFee = paysFeeInSource ? resolveGasBalanceBudget(gas) : 0
        const totalNeeded = candidate + requiredFee
        const affordable = totalNeeded <= balance.amount + Number.EPSILON * Math.max(balance.amount, totalNeeded)
        const withinPreset = affordable && candidate <= payable * (mode === 'half' ? 0.5 : 1)
            && (mode !== 'min' || candidate >= Number(minAmount))
        if (preserveAmount && candidate === probe && withinPreset) return amountText(candidate, token.decimals)
        if (mode === 'min' && target > payable)
            throw new AmountPresetUnavailableError(balance.amount >= target && paysFeeInSource
                ? `Not enough ${feeToken?.symbol ?? token.symbol} for network fees`
                : insufficientBalanceMessage, minAmount)
        if (target === 0) return '0'
        // First establish the preset from the buffered spendable balance. Later
        // reads verify it instead of requiring exactly identical fee estimates.
        const canIncrease = mode === 'max' && gas?.requiredFee !== undefined && target > candidate
        if (affordable && (target === candidate || (mode !== 'min' && withinPreset && attempt > 0 && !canIncrease)))
            return amountText(candidate, token.decimals)
        // Small fee increases can otherwise consume every retry: the previous
        // target sits exactly at the buffered limit. Leave another fee margin
        // when that happens, then verify the reduced amount on the next read.
        // Account reserves stay separate and are never multiplied.
        const maximumFee = gas?.maxFee ?? gas?.requiredFee ?? gas?.gas ?? 0
        const feeMargin = paysFeeInSource ? resolveGasBalanceBudget({ gas: maximumFee }) - maximumFee : 0
        const presetScale = mode === 'half' ? 0.5 : 1
        const smallFeeIncrease = attempt > 0 && mode !== 'min'
            && candidate > target && candidate - target <= feeMargin * presetScale
        const cushionedTarget = Number(resolvePresetAmount(mode, Math.max(0, payable - feeMargin), minimum ?? 0, token.decimals))
        // Extra headroom must not push an otherwise valid transfer below minimum.
        candidate = smallFeeIncrease ? Math.max(Math.min(target, Number(minAmount)), cushionedTarget) : target
    }
    throw new Error('Network fees are changing. Wait a moment and try again.')
}
