import useSWR from "swr"
import { apiClient } from "@/lib/layerSwapApiClient"

export function usePendingFees(addresses: string[]) {
    const key = addresses.length ? ["/integrator-fees/pending", addresses] : null
    return useSWR(key, async () => {
        const amounts = await apiClient.GetPendingFeesAsync(addresses)
        const balances: Record<string, bigint | null> = {}
        for (const address of addresses) {
            const units = amounts?.[address]
            balances[address] = typeof units === "string" && /^\d+$/.test(units) ? BigInt(units) : null
        }
        return balances
    }, { refreshInterval: 60_000, keepPreviousData: true })
}
