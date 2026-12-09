import { NetworkType, type GasWithToken, type NetworkRoute, type Token, type TokenBalance } from '@layerswap/widget-types'
import { resolveMaxAllowedUnits } from '@/components/Input/Amount/helpers'
import { isTestnetApi, ceilToDecimals, truncateToDecimals, parseUnits, formatUnits } from '@layerswap/utils'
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

/** Estimate the actual transfer amount and recheck it when the fee changes. */
export async function calculatePresetAmount({ network, token, balance, limit, minimum, mode = 'max', probeAmount, preserveAmount = false, estimateGas }: {
    network: NetworkRoute
    token: Token
    balance: TokenBalance | undefined
    limit: number | undefined
    minimum?: number
    mode?: AmountPreset
    probeAmount?: string
    preserveAmount?: boolean
    estimateGas: (amount: number, amountInBaseUnits?: string) => Promise<GasWithToken | undefined>
}): Promise<string> {
    if (balance?.error || balance?.amount == null || !Number.isFinite(balance.amount) || balance.amount < 0)
        throw new Error('Could not refresh your balance. Try again.')
    if (limit == null || !Number.isFinite(limit) || limit < 0 || (mode === 'min' && (minimum == null || !Number.isFinite(minimum) || minimum <= 0)))
        throw new AmountPresetUnavailableError('Route limits unavailable')
    const decimals = token.decimals
    const balanceUnits = balance.amountInBaseUnits == null ? parseUnits(balance.amount, decimals) : BigInt(balance.amountInBaseUnits)
    const limitUnits = parseUnits(limit, decimals)
    const upperBound = balanceUnits < limitUnits ? balanceUnits : limitUnits
    const minAmount = resolvePresetAmount('min', 0, minimum ?? 0, decimals)
    const minUnits = parseUnits(minAmount, decimals)
    if (mode === 'min' && minUnits > limitUnits)
        throw new AmountPresetUnavailableError('Route limits unavailable', minAmount)
    if (upperBound === 0n) {
        if (mode === 'min') throw new AmountPresetUnavailableError(`Insufficient ${token.symbol} balance`, minAmount)
        return '0'
    }

    const probe = probeAmount && Number.isFinite(Number(probeAmount)) && Number(probeAmount) > 0
        ? parsePresetInputUnits(probeAmount, decimals) : undefined
    let candidate = probe != null && probe <= upperBound ? probe : upperBound
    if (mode === 'min' && (!preserveAmount || probe !== candidate || candidate < minUnits)) {
        candidate = minUnits < upperBound ? minUnits : upperBound
    }
    if (candidate === 0n) return '0'

    const divisor = mode === 'half' ? 2n : 1n
    for (let attempt = 0; attempt < 4; attempt++) {
        const text = formatUnits(candidate, decimals)
        const gas = await estimateGas(Number(text), balance.amountInBaseUnits == null ? undefined : candidate.toString())
        if (mode === 'min' && minUnits > balanceUnits)
            throw new AmountPresetUnavailableError(`Insufficient ${token.symbol} balance`, minAmount)
        const feeToken = gas?.token ?? network.token
        const maximumFee = gas?.maxFee ?? gas?.requiredFee ?? gas?.gas
        const payable = resolveMaxAllowedUnits({
            fromCurrency: token, native_currency: feeToken, walletBalance: balance, limitsMaxAmount: limit,
            gasAmount: maximumFee, gasReserve: gas?.reserve, depositMethod: 'wallet',
        })
        if (payable == null) throw new Error('Could not estimate the network fee. Try again.')
        if (mode === 'min' && minUnits > payable)
            throw new AmountPresetUnavailableError(`Not enough ${feeToken?.symbol ?? token.symbol} for network fees`, minAmount)

        const maximum = payable / divisor
        const target = mode === 'min' ? minUnits : maximum
        if (target === 0n) return '0'
        // UTXO providers can absorb change into the actual fee. Use their required
        // fee to choose the next amount and their actual fee to verify this one.
        const paysFeeInSource = !feeToken || feeToken.symbol === token.symbol
        const affordable = !paysFeeInSource || !gas || gas.gas <= (maximumFee ?? 0)
            || candidate + parseUnits(ceilToDecimals(gas.gas + (gas.reserve ?? 0), decimals), decimals) <= balanceUnits
        if (affordable && (candidate === target || (preserveAmount && candidate === probe && candidate <= maximum))) return text
        // If a later fee drops, a verified candidate still fits. Providers with an
        // explicit required fee can quote a higher Max for the revised transfer.
        const canIncrease = mode === 'max' && gas?.requiredFee !== undefined
        if (affordable && attempt > 0 && mode !== 'min' && candidate < target && !canIncrease) return text

        const fee = maximumFee ?? 0
        const margin = paysFeeInSource ? parseUnits(resolveGasBalanceBudget({ gas: fee }) - fee, decimals) / divisor : 0n
        // Leave headroom for a small increase on the next read, down to the route minimum.
        if (attempt > 0 && mode !== 'min' && candidate > target && candidate - target <= margin && target > minUnits) {
            candidate = target - margin > minUnits ? target - margin : minUnits
        } else {
            candidate = target
        }
    }
    throw new Error('Network fees are changing. Wait a moment and try again.')
}
