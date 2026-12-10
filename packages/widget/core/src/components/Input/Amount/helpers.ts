import type { Token, TokenBalance } from "@layerswap/widget-types";
import { ceilToDecimals, parseUnits, truncateToDecimals } from "@layerswap/utils";
import { resolveGasBalanceBudget } from "@/lib/gases/resolveGasBalanceBudget";


type ResolveMaxAllowedAmountProps = {
    limitsMaxAmount: number | undefined
    walletBalance: TokenBalance | undefined
    gasAmount: number | undefined
    gasReserve?: number
    fromCurrency: Token
    native_currency: Pick<Token, 'symbol'> | undefined
    depositMethod: 'wallet' | 'deposit_address' | undefined
}

/** Preset callers pass the raw balance to keep the result in integer token units. */
export const resolveMaxAllowedAmount = (props: ResolveMaxAllowedAmountProps, balanceInBaseUnits?: bigint) => {
    const { limitsMaxAmount, walletBalance, gasAmount, gasReserve = 0, fromCurrency, native_currency, depositMethod } = props

    if (!walletBalance || depositMethod !== 'wallet')
        return limitsMaxAmount

    if (walletBalance.error || walletBalance.amount == null || !Number.isFinite(walletBalance.amount) || walletBalance.amount < 0) return undefined
    const balance = balanceInBaseUnits ?? walletBalance.amount
    if (balance === 0 || balance === 0n) return balance

    const paysFee = !native_currency || native_currency.symbol === fromCurrency.symbol
    let fee = 0
    if (paysFee) {
        if (gasAmount == null || !Number.isFinite(gasAmount) || gasAmount < 0 || !Number.isFinite(gasReserve) || gasReserve < 0)
            return undefined
        fee = resolveGasBalanceBudget({ gas: gasAmount, reserve: gasReserve })
    }

    const decimals = fromCurrency.decimals
    if (typeof balance === 'bigint') {
        const spendable = balance - parseUnits(ceilToDecimals(fee, decimals), decimals)
        if (spendable <= 0n) return 0n
        if (limitsMaxAmount == null || !Number.isFinite(limitsMaxAmount)) return spendable
        const cap = parseUnits(Math.max(0, limitsMaxAmount), decimals)
        return spendable < cap ? spendable : cap
    }

    const spendable = paysFee ? Number(truncateToDecimals(String(balance - fee), decimals)) : balance
    return Math.max(0, Math.min(spendable, limitsMaxAmount ?? Infinity))
}
