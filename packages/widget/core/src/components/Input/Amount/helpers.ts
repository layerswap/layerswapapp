import type { GasWithToken, Token, TokenBalance } from "@layerswap/widget-types";
import { maxBigInt, minBigInt } from "@layerswap/utils";
import { getFeeEstimate } from "@/lib/gases/resolveGasBalanceBudget";

type ResolveMaxAllowedAmountProps = {
    limitsMaxAmount: bigint | undefined
    walletBalance: TokenBalance | undefined
    gasData: GasWithToken | undefined
    fromCurrency: Token
    feeToken: Pick<Token, 'symbol'> | undefined
    depositMethod: 'wallet' | 'deposit_address' | undefined
}

export const resolveMaxAllowedAmount = (props: ResolveMaxAllowedAmountProps): bigint | undefined => {
    const { limitsMaxAmount, walletBalance, gasData, fromCurrency, feeToken, depositMethod } = props

    if (!walletBalance || depositMethod !== 'wallet')
        return limitsMaxAmount

    if (walletBalance.error || walletBalance.amount === undefined || walletBalance.amount < 0n) return undefined
    const cap = (value: bigint) => maxBigInt(0n, minBigInt(value, limitsMaxAmount ?? value))
    if (walletBalance.amount === 0n) return 0n
    if (feeToken && feeToken.symbol !== fromCurrency.symbol) return cap(walletBalance.amount)

    // An unavailable estimate is not a zero fee. In particular, changing the
    // amount starts a new estimate; another Max click must not spend its reserve.
    if (!gasData) return undefined
    const { bufferedFee } = getFeeEstimate(gasData)
    const reserve = gasData.reserve ?? 0n
    if (bufferedFee < 0n || gasData.gas < 0n || reserve < 0n) return undefined

    return cap(walletBalance.amount - bufferedFee - reserve)
}
