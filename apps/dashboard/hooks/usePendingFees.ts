import useSWR from "swr"
import { apiClient } from "@/lib/layerSwapApiClient"

export function usePendingFees(addresses: string[]) {
    const recipients = [...new Set(addresses.map(address => address.toLowerCase()))].sort()
    const key = recipients.length ? ["/integrator-fees/pending", recipients] : null
    return useSWR(key, async () => {
        const amounts = await apiClient.GetPendingFeesAsync(recipients)
        const balances: Record<string, bigint | null> = {}
        for (const address of recipients) {
            const units = amounts?.[address]
            balances[address] = typeof units === "string" && /^\d+$/.test(units) ? BigInt(units) : null
        }
        return balances
    }, { refreshInterval: 60_000, keepPreviousData: true })
}
