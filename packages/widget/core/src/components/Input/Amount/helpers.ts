import type { GasWithToken, TokenBalance, Token } from "@layerswap/widget-types";
import { ceilToDecimals, formatUnits, parseUnits, truncateToDecimals } from "@layerswap/utils";
import { resolveGasBalanceBudget } from "@/lib/gases/resolveGasBalanceBudget";


type SpendableAmountProps = {
    limitsMaxAmount: number | undefined
    walletBalance: TokenBalance | undefined
    gas?: Pick<GasWithToken, 'gas' | 'maxFee' | 'requiredFee' | 'reserve'>
    fromCurrency: Token
    native_currency: Pick<Token, 'symbol'> | undefined
    depositMethod: 'wallet' | 'deposit_address' | undefined
}

/** Token amount after the route cap and fee reserve. A decimal string preserves an exact on-chain balance. */
export function resolveSpendableAmount({
    limitsMaxAmount, walletBalance, gas, fromCurrency, native_currency, depositMethod,
}: SpendableAmountProps): number | string | undefined {
    if (!walletBalance || depositMethod !== 'wallet') return limitsMaxAmount
    const { amount, amountInBaseUnits, error } = walletBalance
    if (error || amount == null || !Number.isFinite(amount) || amount < 0) return undefined
    if (amount === 0) return 0

    const paysFee = !native_currency || native_currency.symbol === fromCurrency.symbol
    let fee = 0
    if (paysFee) {
        if (!gas) return undefined
        const quotedFee = gas.maxFee ?? gas.requiredFee ?? gas.gas
        const reserve = gas.reserve ?? 0
        if (![gas.gas, quotedFee, reserve].every(value => Number.isFinite(value) && value >= 0)) {
            return undefined
        }
        fee = resolveGasBalanceBudget({ gas: quotedFee, reserve })
    }

    const decimals = fromCurrency.decimals
    if (amountInBaseUnits != null) {
        let units = BigInt(amountInBaseUnits) - parseUnits(ceilToDecimals(fee, decimals), decimals)
        if (limitsMaxAmount != null && Number.isFinite(limitsMaxAmount)) {
            const cap = parseUnits(Math.max(0, limitsMaxAmount), decimals)
            if (cap < units) units = cap
        }
        return formatUnits(units > 0n ? units : 0n, decimals)
    }
    const payable = paysFee ? Number(truncateToDecimals(String(amount - fee), decimals)) : amount
    return Math.max(0, Math.min(payable, limitsMaxAmount ?? Infinity))
}
