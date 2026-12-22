'use client'
import type { GasProps, GasWithToken, Network, Token, Wallet } from '@layerswap/widget-types';
import { resolverService } from "../resolvers/resolverService"
import useSWR from "swr"
import { getKey, useBalanceStore } from "../../stores/balanceStore"

type GasOptions = {
    enabled?: boolean
    keepPreviousData?: boolean
    transaction?: Pick<GasProps, 'recipientAddress' | 'callData' | 'depositAmount'>
}

const useSWRGas = (
    address: string | undefined | null,
    network: Network | undefined | null,
    token?: Token | null,
    amount?: bigint | null,
    wallet?: Wallet,
    { enabled = true, keepPreviousData = false, transaction }: GasOptions = {},
): { gasData: GasWithToken | undefined, isGasLoading: boolean, gasError: any } => {

    const hasAmount = amount != null
    const balanceAmount = useBalanceStore(state => {
        if (!enabled || hasAmount || !address || !network || !token) return undefined
        return state.balances[getKey(address, network.name)]?.data?.balances?.find(
            balance => balance.network === network.name && balance.token === token.symbol
        )?.amount
    })
    const estimationAmount = hasAmount ? amount : balanceAmount
    const hasTransaction = transaction?.recipientAddress != null && transaction.callData != null
    const canEstimate = estimationAmount !== undefined && (hasTransaction ? estimationAmount >= 0n : estimationAmount > 0n)
    const baseKey = `/gases/${address}/${network?.name}/${token?.symbol}/${estimationAmount}`
    // Wallet capabilities can change which token pays the fee.
    const gasKey = [baseKey, wallet?.metadata?.capabilities ?? null,
        ...(hasTransaction ? [transaction.recipientAddress, transaction.callData, transaction.depositAmount] : [])]

    // Preserve the last values while hidden controls finish their collapse animation.
    const { data: gasData, error: gasError, isLoading } = useSWR((enabled && network && token && address && canEstimate) ? gasKey : null, () => {
        if (!network || !token || !address || !canEstimate) return
        return resolverService.getGasResolver().getGas({ address, network, token, amount: estimationAmount, wallet, ...transaction })
    }, { refreshInterval: enabled ? 60000 : 0, keepPreviousData: keepPreviousData || !enabled })

    return {
        gasData,
        isGasLoading: isLoading,
        gasError: gasError
    }
}

export default useSWRGas
