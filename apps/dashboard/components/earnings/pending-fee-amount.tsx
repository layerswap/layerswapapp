import { formatUnits } from "viem"
import { formatUsdc } from "@/lib/vaultatory/contract"

export function PendingFeeAmount({ amount, loading, showUnit = false }: {
    amount?: bigint; loading: boolean; showUnit?: boolean
}) {
    if (loading) return <span className="text-muted-foreground">Loading…</span>
    if (amount === undefined) return <span className="text-muted-foreground">Unavailable</span>
    return <span title={`${formatUnits(amount, 6)} USDC`}>{formatUsdc(amount)}{showUnit ? " USDC" : ""}</span>
}
