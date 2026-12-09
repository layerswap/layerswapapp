import { NetworkType, type GasWithToken, type NetworkRoute, type Token, type TokenBalance } from '@layerswap/widget-types'
import { resolveSpendableAmount } from '@/components/Input/Amount/helpers'
import { isTestnetApi, ceilToDecimals, formatUnits, parseUnits } from '@layerswap/utils'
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

function presetUnits(mode: AmountPreset, value: number | string, decimals: number): bigint {
    if (mode === 'min') return parseUnits(ceilToDecimals(Number(value), decimals), decimals)
    if (typeof value === 'number') {
        return parseUnits(mode === 'half' ? value / 2 : value, decimals)
    }
    const units = parseUnits(value, decimals)
    return mode === 'half' ? units / 2n : units
}

export function resolvePresetAmount(mode: AmountPreset, value: number | string | undefined, decimals: number): string | undefined {
    if (value == null || !Number.isFinite(Number(value)) || Number(value) < 0) return undefined
    return formatUnits(presetUnits(mode, value, decimals), decimals)
}

/** Preserve decimal digits from the form, including partner-provided prefills. */
export function parsePresetInputUnits(amount: string, decimals: number): bigint {
    const draft = String(amount).trim().replace(/^\+/, '')
    return parseUnits(/^(?:\d+\.?\d*|\.\d+)$/.test(draft) ? draft : Number(draft), decimals)
}

export function isPresetBelowMinimum(amount: string, minimum: number, decimals: number): boolean {
    return minimum > 0 && parseUnits(amount, decimals) < presetUnits('min', minimum, decimals)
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
    const decimals = token.decimals
    const exactBalance = balance.amountInBaseUnits
    const balanceUnits = exactBalance == null ? parseUnits(balance.amount, decimals) : BigInt(exactBalance)
    const limitUnits = parseUnits(limit, decimals)
    const upperBound = balanceUnits < limitUnits ? balanceUnits : limitUnits
    const minUnits = presetUnits('min', Math.max(0, minimum ?? 0), decimals)
    const minAmount = formatUnits(minUnits, decimals)
    if (mode === 'min' && minUnits > limitUnits)
        throw new AmountPresetUnavailableError('Route limits unavailable', minAmount)
    const emptyBalance = exactBalance == null ? Math.min(balance.amount, limit) === 0 : upperBound === 0n
    if (mode === 'min' && (emptyBalance || (exactBalance != null && minUnits > balanceUnits)))
        throw new AmountPresetUnavailableError(`Insufficient ${token.symbol} balance`, minAmount)
    if (emptyBalance) return '0'

    const probeNumber = Number(probeAmount)
    let probe: bigint | undefined
    if (probeAmount && Number.isFinite(probeNumber) && probeNumber > 0) {
        probe = exactBalance == null ? parseUnits(probeNumber, decimals) : parsePresetInputUnits(probeAmount, decimals)
    }
    let candidate = probe != null && probe <= upperBound ? probe : upperBound
    if (mode === 'min' && (!preserveAmount || candidate !== probe || candidate < minUnits)) candidate = minUnits
    if (candidate === 0n && exactBalance == null) return '0'

    for (let attempt = 0; attempt < 4; attempt++) {
        const text = formatUnits(candidate, decimals)
        const amount = Number(text)
        const gas = await estimateGas(amount, exactBalance == null ? undefined : candidate.toString())
        const feeToken = gas?.token ?? network.token
        const maximumFee = gas?.maxFee ?? gas?.requiredFee ?? gas?.gas
        const payable = resolveSpendableAmount({
            fromCurrency: token, native_currency: feeToken, walletBalance: balance, limitsMaxAmount: limit,
            gas, depositMethod: 'wallet',
        })
        if (payable == null) throw new Error('Could not estimate the network fee. Try again.')
        const ceiling = parseUnits(payable, decimals)
        if (mode === 'min' && minUnits > balanceUnits)
            throw new AmountPresetUnavailableError(`Insufficient ${token.symbol} balance`, minAmount)
        if (mode === 'min' && minUnits > ceiling)
            throw new AmountPresetUnavailableError(`Not enough ${feeToken?.symbol ?? token.symbol} for network fees`, minAmount)
        const target = mode === 'min' ? minUnits : presetUnits(mode, payable, decimals)
        if (target === 0n) return '0'

        // A UTXO quote can absorb change into its actual fee, even when the fee used to choose Max is lower.
        const paysFee = !feeToken || feeToken.symbol === token.symbol
        const requiredFee = paysFee ? resolveGasBalanceBudget(gas) : 0
        const total = amount + requiredFee
        const affordable = exactBalance == null
            ? total <= balance.amount + Number.EPSILON * Math.max(balance.amount, total)
            : candidate + parseUnits(ceilToDecimals(requiredFee, decimals), decimals) <= balanceUnits
        const withinPreset = candidate <= (mode === 'min' ? ceiling : target)
        const matchesProbe = exactBalance == null ? amount === probeNumber : candidate === probe
        if (affordable && preserveAmount && matchesProbe && withinPreset) return text
        const canIncrease = mode === 'max' && gas?.requiredFee != null && exactBalance == null
        if (affordable && (candidate === target || (attempt > 0 && mode !== 'min' && candidate < target && !canIncrease))) return text

        // Leave extra headroom for a rising fee without crossing the route minimum.
        const previous = candidate
        candidate = target
        if (attempt > 0 && mode !== 'min' && paysFee && gas && target > minUnits) {
            const fee = maximumFee ?? 0
            const margin = exactBalance == null ? resolveGasBalanceBudget({ gas: fee }) - fee
                : Math.max(0, requiredFee - gas.gas - (gas.reserve ?? 0))
            const marginUnits = parseUnits(margin, decimals) / (mode === 'half' ? 2n : 1n)
            if (previous > target && previous - target <= marginUnits) {
                const cushioned = typeof payable === 'number'
                    ? presetUnits(mode, Math.max(0, payable - margin), decimals)
                    : target - marginUnits
                candidate = cushioned > minUnits ? cushioned : minUnits
            }
        }
    }
    throw new Error('Network fees are changing. Wait a moment and try again.')
}
