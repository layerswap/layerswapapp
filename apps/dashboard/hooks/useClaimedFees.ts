import type { AxiosError } from "axios"
import useSWR from "swr"
import { parseUnits } from "viem"
import { apiClient, type ClaimedFeeTransaction } from "@/lib/layerSwapApiClient"
import { USDC_DECIMALS } from "@/lib/vaultatory/contract"

export type ClaimHistory = {
    total: bigint
    transactions: ClaimedFeeTransaction<bigint>[]
}

async function loadClaimHistory(addresses: string[]) {
    const { claim_txns: claims } = await apiClient.GetClaimedFeesAsync(addresses)
    const histories: Record<string, ClaimHistory> = {}
    for (const address of addresses) {
        histories[address] = { total: 0n, transactions: [] }
    }

    for (const claim of claims) {
        const history = histories[claim.address]
        const amount = parseUnits(String(claim.amount), USDC_DECIMALS)
        history.total += amount
        history.transactions.push({ ...claim, amount })
    }
    return histories
}

export function useClaimedFees(addresses: string[]) {
    const key = addresses.length ? ["/integrator-fees/claimed", addresses] : null
    const { data, error, isLoading, isValidating, mutate } = useSWR(key, () => loadClaimHistory(addresses), {
        onErrorRetry(error: AxiosError, _key, _config, revalidate, { retryCount }) {
            if (error.response?.status !== 503 || retryCount >= 5) return
            const delay = (Number(error.response.headers?.["retry-after"]) || 30) * 1000
            window.setTimeout(() => revalidate({ retryCount }), delay)
        },
    })

    return { data: error ? undefined : data, isLoading: isLoading && !error, isValidating, mutate }
}
