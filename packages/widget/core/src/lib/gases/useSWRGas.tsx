'use client'
import type { GasProps, GasWithToken, Network, Token, Wallet } from '@layerswap/widget-types';
import { resolverService } from "../resolvers/resolverService"
import useSWR from "swr"
import { getKey, useBalanceStore } from "../../stores/balanceStore"

export type GasEstimate = {
    gasData: GasWithToken | undefined
    isGasLoading: boolean
    isPreliminary?: boolean
    /** Created swaps follow their execution plan. Drafts use the wallet preference. */
    isGasless?: boolean
}

type GasOptions = {
    enabled?: boolean
    transaction?: Pick<GasProps, 'recipientAddress' | 'callData'>
    /** Self-paid signatures and batches need a gas check without a single transfer amount. */
    estimateWithoutAmount?: boolean
}

const useSWRGas = (
    address: string | undefined | null,
    network: Network | undefined | null,
    token?: Token | null,
    amount?: bigint | null,
    wallet?: Wallet,
    { enabled = true, transaction, estimateWithoutAmount = false }: GasOptions = {},
): GasEstimate & { gasError: any } => {

    const hasAmount = amount != null
    const balanceAmount = useBalanceStore(state => {
        if (!enabled || hasAmount || estimateWithoutAmount || !address || !network || !token) return undefined
        return state.balances[getKey(address, network.name)]?.data?.balances?.find(
            balance => balance.network === network.name && balance.token === token.symbol
        )?.amount
    })
    const estimationAmount = hasAmount ? amount : balanceAmount
    const hasTransaction = transaction?.recipientAddress != null && transaction.callData != null
    const canEstimate = estimationAmount === undefined
        ? estimateWithoutAmount && !hasTransaction
        : hasTransaction ? estimationAmount >= 0n : estimationAmount > 0n
    const baseKey = `/gases/${address}/${network?.name}/${token?.symbol}/${estimationAmount}`
    // Wallet capabilities can change which token pays the fee.
    const gasKey = [baseKey, wallet?.metadata?.capabilities ?? null,
        ...(hasTransaction ? [transaction.recipientAddress, transaction.callData] : [])]

    // Preserve the last values while hidden controls finish their collapse animation.
    const { data: gasData, error: gasError, isLoading } = useSWR((enabled && network && token && address && canEstimate) ? gasKey : null, () => {
        if (!network || !token || !address || !canEstimate) return
        return resolverService.getGasResolver().getGas({ address, network, token, amount: estimationAmount, wallet, ...transaction })
    }, { refreshInterval: enabled ? 60000 : 0, keepPreviousData: !enabled })

    return {
        gasData,
        isGasLoading: isLoading,
        gasError: gasError
    }
}

export default useSWRGas
