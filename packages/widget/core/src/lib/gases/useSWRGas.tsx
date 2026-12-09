'use client'
import { type Wallet } from '@layerswap/widget-types';
import { Network, Token } from "@layerswap/widget-types";
import { resolverService } from "../resolvers/resolverService"
import { GasWithToken } from "@layerswap/widget-types";
import useSWR from "swr"
import { getKey, useBalanceStore } from "../../stores/balanceStore"
import type { GasProps } from '@layerswap/widget-types'
import { parseUnits } from '@layerswap/utils/common'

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

    const draft = typeof amount === 'string' ? amount.trim() : undefined
    const hasAmount = amount != null && draft !== ''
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
    const baseKey = `/gases/${address}/${network?.name}/${token?.symbol}/${draft || estimationAmount}`
    // An adapter can use account metadata to simulate the transfer or select its fee token.
    const gasKey = [baseKey, wallet?.metadata?.capabilities ?? (wallet?.metadata ? wallet.id : null),
        ...(balance?.amountInBaseUnits != null ? [balance.amountInBaseUnits] : []),
        ...(hasTransaction ? [transaction.recipientAddress, transaction.callData, transaction.amountInBaseUnits ?? null] : [])]

    // Preserve the last values while hidden controls finish their collapse animation.
    const { data: gasData, error: gasError, isLoading } = useSWR((enabled && network && token && address && canEstimate) ? gasKey : null, () => {
        if (!network || !token || !address || !canEstimate) return
        let amountInBaseUnits = transaction?.amountInBaseUnits ?? balance?.amountInBaseUnits
        const decimal = draft?.match(/^\+?(\d*\.?\d*)$/)?.[1]
        if (amountInBaseUnits == null && decimal && token.decimals != null) {
            // A token switch can leave a draft with more decimals than the new token supports.
            const fraction = decimal.split('.')[1] ?? ''
            if (/[1-9]/.test(fraction.slice(token.decimals))) return
            amountInBaseUnits = parseUnits(decimal, token.decimals).toString()
        }
        return resolverService.getGasResolver().getGas({
            address, network, token, amount: estimationAmount, wallet, ...transaction, amountInBaseUnits,
        })
    }, { refreshInterval: enabled ? 60000 : 0, keepPreviousData: keepPreviousData || !enabled })

    return {
        gasData,
        isGasLoading: isLoading,
        gasError: gasError
    }
}

export default useSWRGas
