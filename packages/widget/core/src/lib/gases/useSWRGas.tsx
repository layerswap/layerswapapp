'use client'
import type { GasProps, GasWithToken, Network, Token, Wallet } from '@layerswap/widget-types'
import { useGasResolver } from '../../context/resolverContext'
import useSWR from "swr"
import { formatUnits } from "@layerswap/utils"
import { getKey, useBalanceStore } from "../../stores/balanceStore"

type GasOptions = {
    enabled?: boolean
    transaction?: Pick<GasProps, 'recipientAddress' | 'callData' | 'amountInBaseUnits'>
    /** Display-only: show the previous estimate while a new amount loads. */
    keepPreviousData?: boolean
}

const useSWRGas = (
    address: string | undefined | null,
    network: Network | undefined | null,
    token?: Token | null,
    amount?: number | string | null,
    wallet?: Wallet,
    { enabled = true, transaction, keepPreviousData = false }: GasOptions = {},
): { gasData: GasWithToken | undefined, isGasLoading: boolean, gasError: any } => {

    if (typeof amount === 'string') amount = amount.trim()
    const hasAmount = amount != null && amount !== ''
    const balance = useBalanceStore(state => {
        if (hasAmount || !address || !network || !token) return undefined
        return state.balances[getKey(address, network.name)]?.data?.balances?.find(
            balance => balance.network === network.name && balance.token === token.symbol
        )
    })
    const estimationAmount = hasAmount ? Number(amount) : balance?.amount
    const hasTransaction = transaction?.recipientAddress != null && transaction.callData != null
    const canEstimate = estimationAmount !== undefined && Number.isFinite(estimationAmount)
        && (hasTransaction ? estimationAmount >= 0 : estimationAmount > 0)
    const cacheAmount = balance?.amountInBaseUnits != null && token
        ? formatUnits(BigInt(balance.amountInBaseUnits), token.decimals) : amount || estimationAmount
    const baseKey = `/gases/${address}/${network?.name}/${token?.symbol}/${cacheAmount}`
    // Wallet capabilities can change which token pays the fee.
    const gasKey = [baseKey, wallet?.metadata?.capabilities ?? null,
        ...(hasTransaction ? [transaction.recipientAddress, transaction.callData, transaction.amountInBaseUnits ?? null] : [])]

    const resolver = useGasResolver()
    const args = enabled && address && network && token && canEstimate
        ? { address, network, token, amount: estimationAmount, wallet, amountInBaseUnits: balance?.amountInBaseUnits, ...transaction }
        : undefined
    const key = args ? gasKey : null
    const fetchGas = args && resolver?.getFetcher(args, typeof amount === 'string' ? amount : undefined)
    // A wallet can connect while the display stays mounted on the same cache key.
    const estimate = useSWR(fetchGas ? key : null, fetchGas ?? null, { refreshInterval: 60000 })
    const { data: gasData, error: gasError, isLoading } = useSWR<GasWithToken>(key, null, {
        keepPreviousData: keepPreviousData || !enabled,
    })

    return {
        gasData,
        isGasLoading: estimate.isLoading || isLoading,
        gasError: gasError
    }
}

export default useSWRGas
