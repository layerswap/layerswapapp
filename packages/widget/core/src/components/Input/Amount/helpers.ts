import { TokenBalance } from "@layerswap/widget-types";
import { Token } from "@layerswap/widget-types";
import { maxBigInt, minBigInt } from "@layerswap/utils";
import { resolveGasBalanceBudget } from "@/lib/gases/resolveGasBalanceBudget";


type ResolveMaxAllowedAmountProps = {
    limitsMaxAmount: bigint | undefined
    walletBalance: TokenBalance | undefined
    gasAmount: bigint | undefined
    gasReserve?: bigint
    fromCurrency: Token
    native_currency: Pick<Token, 'symbol'> | undefined
    depositMethod: 'wallet' | 'deposit_address' | undefined
}

export const resolveMaxAllowedAmount = (props: ResolveMaxAllowedAmountProps): bigint | undefined => {
    const { limitsMaxAmount, walletBalance, gasAmount, gasReserve = 0n, fromCurrency, native_currency, depositMethod } = props

    if (!walletBalance || depositMethod !== 'wallet')
        return limitsMaxAmount

    if (walletBalance.error || walletBalance.amount === undefined || walletBalance.amount < 0n) return undefined
    const cap = (value: bigint) => maxBigInt(0n, minBigInt(value, limitsMaxAmount ?? value))
    if (walletBalance.amount === 0n) return 0n
    const shouldPayGasWithTheToken = native_currency?.symbol === fromCurrency?.symbol || !native_currency
    if (!shouldPayGasWithTheToken)
        return cap(walletBalance.amount)

    // An unavailable estimate is not a zero fee. In particular, changing the
    // amount starts a new estimate; another Max click must not spend its reserve.
    if (gasAmount === undefined || gasAmount < 0n || gasReserve < 0n)
        return undefined

    const res = resolveNativePayableAmount(walletBalance.amount, gasAmount, gasReserve)
    return cap(res)
}

/** Native balance left to send after the buffered gas fee and the reserve the network requires to stay in the account. */
export const resolveNativePayableAmount = (balance: bigint, gasAmount: bigint, gasReserve: bigint) =>
    balance - resolveGasBalanceBudget({ gas: gasAmount, reserve: gasReserve })
