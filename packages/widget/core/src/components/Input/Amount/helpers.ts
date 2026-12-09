import type { GasWithToken, TokenBalance, Token } from "@layerswap/widget-types";
import { ceilToDecimals, formatUnits, parseUnits, truncateToDecimals } from "@layerswap/utils";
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

/** Token amount after the route cap and fee reserve. A decimal string preserves an exact on-chain balance. */
export function resolveSpendableAmount({
    limitsMaxAmount, walletBalance, gas, fromCurrency, native_currency, depositMethod,
}: Omit<ResolveMaxAllowedAmountProps, 'gasAmount' | 'gasReserve'> & { gas?: Pick<GasWithToken, 'gas' | 'maxFee' | 'requiredFee' | 'reserve'> }): number | string | undefined {
    if (!walletBalance || depositMethod !== 'wallet') return limitsMaxAmount
    const { amount, amountInBaseUnits, error } = walletBalance
    if (error || amount == null || !Number.isFinite(amount) || amount < 0) return undefined
    if (amount === 0) return 0

    const paysFee = !native_currency || native_currency.symbol === fromCurrency.symbol
    let fee = 0
    if (paysFee) {
        const gasAmount = gas?.maxFee ?? gas?.requiredFee ?? gas?.gas
        const gasReserve = gas?.reserve ?? 0
        if (gasAmount == null || !Number.isFinite(gasAmount) || gasAmount < 0 || !Number.isFinite(gasReserve) || gasReserve < 0)
            return undefined
        if (amountInBaseUnits != null && (!gas || !Number.isFinite(gas.gas) || gas.gas < 0)) return undefined
        fee = resolveGasBalanceBudget(amountInBaseUnits == null ? { gas: gasAmount, reserve: gasReserve } : gas)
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

export function resolveMaxAllowedAmount(props: ResolveMaxAllowedAmountProps): number | undefined {
    const gas = props.gasAmount == null ? undefined : { gas: props.gasAmount, reserve: props.gasReserve }
    const amount = resolveSpendableAmount({ ...props, gas })
    return amount == null ? undefined : Number(amount)
}
