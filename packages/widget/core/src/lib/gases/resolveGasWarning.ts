import { NetworkType, type GasWithToken, type Network, type Token, type TokenBalance } from '@layerswap/widget-types'
import { getFeeEstimate, resolveGasBalanceBudget } from './resolveGasBalanceBudget'

interface GasWarningParams {
    network: Network | undefined
    token: Token | undefined
    amount: bigint | undefined
    balances: TokenBalance[] | null | undefined
    gasData: GasWithToken | undefined
    minAllowedAmount?: bigint
    maxAllowedAmount?: bigint
    hasTransaction?: boolean
}

type GasWarning = {
    outOfGas: boolean
    nativeGasShortage?: { requiredFee: bigint, availableBalance: bigint, symbol: string }
}

export function resolveGasWarning({
    network, token, amount, balances, gasData, minAllowedAmount, maxAllowedAmount, hasTransaction,
}: GasWarningParams): GasWarning {
    const native = network?.token
    if (!network || !native || !token || !gasData) return { outOfGas: false }

    const balance = balances?.find(item =>
        item.network === network.name && item.token === native.symbol && item.isNativeCurrency
    )?.amount
    if (balance == null) return { outOfGas: false }

    // An ERC-20 transfer can run short of native gas independently of the token amount.
    const { transactionFee: requiredFee } = getFeeEstimate(gasData)
    if (network.type === NetworkType.EVM && token.contract && gasData.token.symbol === native.symbol && requiredFee > balance) {
        return {
            outOfGas: false,
            nativeGasShortage: { requiredFee, availableBalance: balance, symbol: native.symbol },
        }
    }

    if (token.symbol !== native.symbol || !amount || minAllowedAmount == null || maxAllowedAmount == null) {
        return { outOfGas: false }
    }

    const gasAndReserve = hasTransaction && gasData.requiredFee !== undefined
        ? gasData.gas + (gasData.reserve ?? 0n)
        : resolveGasBalanceBudget(gasData)

    const outOfGas = amount <= balance && amount + gasAndReserve > balance
        && balance > minAllowedAmount && balance <= maxAllowedAmount + gasAndReserve
    return { outOfGas }
}
