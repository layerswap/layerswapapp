import { NetworkType, type GasWithToken, type NetworkRoute, type Token, type TokenBalance } from '@layerswap/widget-types'
import { resolveMaxAllowedAmount } from '@/components/Input/Amount/helpers'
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

function presetUnits(mode: AmountPreset, value: number | bigint, decimals: number): bigint {
    if (typeof value === 'bigint') return mode === 'half' ? value / 2n : value
    if (mode === 'min') return parseUnits(ceilToDecimals(value, decimals), decimals)
    return parseUnits(mode === 'half' ? value / 2 : value, decimals)
}

export function resolvePresetAmount(mode: AmountPreset, value: number | bigint | undefined, decimals: number): string | undefined {
    if (value == null || value < 0 || (typeof value === 'number' && !Number.isFinite(value))) return undefined
    return formatUnits(presetUnits(mode, value, decimals), decimals)
}

/** Preserve decimal digits from the form, including partner-provided prefills. */
export function parsePresetInputUnits(amount: string, decimals: number): bigint {
    const draft = String(amount).trim().replace(/^\+/, '')
    return parseUnits(/^(?:\d+\.?\d*|\.\d+)$/.test(draft) ? draft : Number(draft), decimals)
}

/** Convert a positive draft to token units before comparing it with the wallet balance. */
export function presetProbeUnits(draft: string | number | undefined, decimals: number): bigint | undefined {
    const amount = Number(draft)
    if (!Number.isFinite(amount) || amount <= 0) return undefined
    return typeof draft === 'string' ? parsePresetInputUnits(draft, decimals) : parseUnits(amount, decimals)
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
    const exactBalance = balance.amountInBaseUnits == null ? undefined : BigInt(balance.amountInBaseUnits)
    const balanceUnits = exactBalance ?? parseUnits(balance.amount, decimals)
    const limitUnits = parseUnits(limit, decimals)
    const upperBound = balanceUnits < limitUnits ? balanceUnits : limitUnits
    const minUnits = presetUnits('min', Math.max(0, minimum ?? 0), decimals)
    const minAmount = formatUnits(minUnits, decimals)
    if (mode === 'min' && minUnits > limitUnits)
        throw new AmountPresetUnavailableError('Route limits unavailable', minAmount)
    const insufficientForMin = mode === 'min' && minUnits > balanceUnits
    const emptyBalance = exactBalance == null ? Math.min(balance.amount, limit) === 0 : upperBound === 0n
    if (insufficientForMin && (emptyBalance || exactBalance != null))
        throw new AmountPresetUnavailableError(`Insufficient ${token.symbol} balance`, minAmount)
    if (emptyBalance) return '0'

    const probe = presetProbeUnits(exactBalance == null ? Number(probeAmount) : probeAmount, decimals)
    let candidate = probe != null && probe <= upperBound ? probe : upperBound
    if (mode === 'min' && (!preserveAmount || candidate !== probe || candidate < minUnits)) candidate = minUnits
    if (candidate === 0n && exactBalance == null) return '0'

    for (let attempt = 0; attempt < 4; attempt++) {
        const text = formatUnits(candidate, decimals)
        const amount = Number(text)
        const gas = await estimateGas(amount, exactBalance == null ? undefined : candidate.toString())
        const feeToken = gas?.token ?? network.token
        const sourceGas = !feeToken || feeToken.symbol === token.symbol ? gas : undefined
        const payable = resolveMaxAllowedAmount({
            fromCurrency: token, native_currency: feeToken, walletBalance: balance, limitsMaxAmount: limit,
            gasAmount: gas?.maxFee ?? gas?.requiredFee ?? gas?.gas, gasReserve: gas?.reserve, depositMethod: 'wallet',
        }, exactBalance)
        if (payable == null || (sourceGas && (!Number.isFinite(sourceGas.gas) || sourceGas.gas < 0)))
            throw new Error('Could not estimate the network fee. Try again.')
        const ceiling = presetUnits(mode === 'half' ? 'half' : 'max', payable, decimals)
        if (insufficientForMin)
            throw new AmountPresetUnavailableError(`Insufficient ${token.symbol} balance`, minAmount)
        if (mode === 'min' && minUnits > ceiling)
            throw new AmountPresetUnavailableError(`Not enough ${feeToken?.symbol ?? token.symbol} for network fees`, minAmount)
        const target = mode === 'min' ? minUnits : ceiling
        // A reviewed Starknet Max can use the headroom left for the wallet's signing cap.
        const useSigningCap = preserveAmount && mode === 'max' && candidate === probe
            && network.type === NetworkType.Starknet && sourceGas?.maxFee != null
        const feeBudget = resolveGasBalanceBudget(sourceGas, useSigningCap ? 'confirmation' : 'preset')
        const total = amount + feeBudget
        let coversActualFee = total <= balance.amount + Number.EPSILON * Math.max(balance.amount, total)
        if (exactBalance != null || useSigningCap) {
            const cap = useSigningCap ? sourceGas?.maxFeeInBaseUnits : undefined
            const requiredUnits = cap == null
                ? parseUnits(ceilToDecimals(feeBudget, decimals), decimals)
                : BigInt(cap) + parseUnits(ceilToDecimals(sourceGas?.reserve ?? 0, decimals), decimals)
            coversActualFee = candidate + requiredUnits <= balanceUnits
        }
        if (useSigningCap && coversActualFee) return text
        if (target === 0n) return '0'

        const matchesProbe = exactBalance == null ? amount === Number(probeAmount) : candidate === probe
        const keepReviewedAmount = preserveAmount && matchesProbe && candidate <= ceiling
        // Bitcoin's required fee can fall when the transaction stops creating a change output.
        const canIncrease = mode === 'max' && gas?.requiredFee != null
        const verifiedLowerAmount = attempt > 0 && mode !== 'min' && candidate < target && !canIncrease
        if (coversActualFee && (keepReviewedAmount || candidate === target || verifiedLowerAmount)) return text

        const decrease = candidate - target
        candidate = target
        if (attempt === 0 || decrease <= 0n || target <= minUnits) continue

        // On a small fee increase leave one extra fee buffer, capped at the route minimum.
        const fee = sourceGas?.maxFee ?? sourceGas?.requiredFee ?? sourceGas?.gas ?? 0
        const margin = resolveGasBalanceBudget({ gas: fee }) - fee
        const marginUnits = parseUnits(margin, decimals) / (mode === 'half' ? 2n : 1n)
        if (decrease <= marginUnits) {
            const cushioned = typeof payable === 'number'
                ? presetUnits(mode, Math.max(0, payable - margin), decimals)
                : target - marginUnits
            candidate = cushioned > minUnits ? cushioned : minUnits
        }
    }
    throw new Error('Network fees are changing. Wait a moment and try again.')
}
