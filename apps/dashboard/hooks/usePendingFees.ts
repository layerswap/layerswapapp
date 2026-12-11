import useSWR from "swr"

export function usePendingFees(addresses: string[]) {
    const recipients = [...new Set(addresses.map(a => a.toLowerCase()))].sort()
    const query = new URLSearchParams(recipients.map(a => ["address", a]))
    const key = recipients.length ? `${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/api/pending-fees?${query}` : null
    return useSWR(key, async url => {
        const response = await fetch(url, { credentials: "omit" })
        if (!response.ok) throw new Error("Pending fees unavailable")
        const amounts = await response.json()
        const balances: Record<string, bigint> = {}
        for (const address of recipients) {
            const units = amounts?.[address]
            if (typeof units !== "string" || !/^\d+$/.test(units)) throw new Error("Invalid pending balance")
            balances[address] = BigInt(units)
        }
        return balances
    }, { refreshInterval: 60_000 })
}
