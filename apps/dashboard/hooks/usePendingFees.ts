import useSWR from "swr"
import { apiClient } from "@/lib/layerSwapApiClient"

async function readPendingFees(addresses: string[]) {
    const amounts = await apiClient.GetPendingFeesAsync(addresses)
    const balances: Record<string, bigint | null> = {}
    for (const address of addresses) {
        const units = amounts?.[address]
        balances[address] = typeof units === "string" && /^\d+$/.test(units) ? BigInt(units) : null
    }
    return balances
}

export function usePendingFees(addresses: string[]) {
    const recipients = [...new Set(addresses.map(address => address.toLowerCase()))].sort()
    const fees = useSWR(recipients.length ? "/integrator-fees/pending" : null, () => readPendingFees(recipients), { refreshInterval: 60_000 })
    const known = fees.data
    const missing = known ? recipients.filter(address => !(address in known)) : []
    const added = useSWR(missing.length ? ["/integrator-fees/pending", missing] : null, () => readPendingFees(missing), {
        onSuccess: amounts => void fees.mutate(current => ({ ...current, ...amounts }), { revalidate: false }),
    })
    return {
        data: known,
        mutate: fees.mutate,
        isLoading: (fees.isLoading && !fees.error) || (added.isLoading && !added.error),
        isValidating: fees.isValidating || added.isValidating,
    }
}
