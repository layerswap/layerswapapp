'use client'
import { type Wallet } from '@layerswap/widget-types';
import { NetworkType, type Network, type Token } from "@layerswap/widget-types";
import { resolverService } from "../resolvers/resolverService"
import { GasWithToken } from "@layerswap/widget-types";
import useSWR from "swr"
import { parseUnits } from "@layerswap/utils/common"
import { getKey, useBalanceStore } from "../../stores/balanceStore"
import type { GasProps } from '@layerswap/widget-types'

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
    let canEstimate = estimationAmount !== undefined && Number.isFinite(estimationAmount)
        && (hasTransaction ? estimationAmount >= 0 : estimationAmount > 0)
    const isStarknet = network?.type === NetworkType.Starknet
    let amountInBaseUnits = transaction?.amountInBaseUnits
    if (amountInBaseUnits == null && isStarknet && token && canEstimate) {
        if (!hasAmount) amountInBaseUnits = balance?.amountInBaseUnits
        else if (typeof amount === 'string' && /^\+?\d*\.?\d*$/.test(amount)) {
            const fraction = amount.split('.')[1] ?? ''
            // A token switch can leave a draft with more decimals than the new token supports.
            canEstimate = !/[1-9]/.test(fraction.slice(token.decimals))
            if (canEstimate) amountInBaseUnits = parseUnits(amount.replace(/^\+/, ''), token.decimals).toString()
        }
    }
    const baseKey = `/gases/${address}/${network?.name}/${token?.symbol}/${estimationAmount}`
    // Wallet capabilities can change which token pays the fee.
    const gasKey = [baseKey, wallet?.metadata?.capabilities ?? null,
        ...(isStarknet ? [amountInBaseUnits ?? null] : []),
        ...(hasTransaction ? [transaction.recipientAddress, transaction.callData, transaction.amountInBaseUnits ?? null] : [])]

    // Display-only consumers can read the same estimate. Only a connected Starknet wallet can fetch it.
    const fetchGas = isStarknet && !wallet ? null : () => {
        if (!network || !token || !address || !canEstimate) return
        return resolverService.getGasResolver().getGas({ address, network, token, amount: estimationAmount, wallet, ...transaction, amountInBaseUnits })
    }
    // Preserve the last values while hidden controls finish their collapse animation.
    const { data: gasData, error: gasError, isLoading } = useSWR((enabled && network && token && address && canEstimate) ? gasKey : null, fetchGas, {
        refreshInterval: enabled ? 60000 : 0, keepPreviousData: keepPreviousData || !enabled,
    })

    return {
        gasData,
        isGasLoading: isLoading,
        gasError: gasError
    }
}

export default useSWRGas
