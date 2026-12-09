import { TokenBalance } from "@layerswap/widget-types";
import { Token } from "@layerswap/widget-types";
import { ceilToDecimals, formatUnits, parseUnits } from "@layerswap/utils";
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

/** Gas estimation, preset previews and confirmation share the same spendable balance. */
export function resolveMaxAllowedUnits({ limitsMaxAmount, walletBalance, gasAmount, gasReserve = 0, fromCurrency, native_currency, depositMethod }: ResolveMaxAllowedAmountProps): bigint | undefined {
    const decimals = fromCurrency.decimals
    const limit = limitsMaxAmount != null && Number.isFinite(limitsMaxAmount) ? parseUnits(Math.max(0, limitsMaxAmount), decimals) : undefined
    if (!walletBalance || depositMethod !== 'wallet') return limit

    const { amount, amountInBaseUnits } = walletBalance
    if (walletBalance.error || amount == null || !Number.isFinite(amount) || amount < 0) return undefined
    if (amount === 0) return 0n

    let fee = 0
    if (!native_currency || native_currency.symbol === fromCurrency.symbol) {
        if (gasAmount == null || !Number.isFinite(gasAmount) || gasAmount < 0 || !Number.isFinite(gasReserve) || gasReserve < 0) return undefined
        fee = resolveGasBalanceBudget({ gas: gasAmount, reserve: gasReserve })
    }
    // Number-only adapters retain their existing balance-minus-fee rounding.
    const spendable = amountInBaseUnits == null
        ? parseUnits(Math.max(0, amount - fee), decimals)
        : BigInt(amountInBaseUnits) - parseUnits(ceilToDecimals(fee, decimals), decimals)
    if (spendable <= 0n) return 0n
    return limit != null && limit < spendable ? limit : spendable
}

export function resolveMaxAllowedAmount(props: ResolveMaxAllowedAmountProps) {
    const units = resolveMaxAllowedUnits(props)
    return units == null ? undefined : Number(formatUnits(units, props.fromCurrency.decimals))
}
