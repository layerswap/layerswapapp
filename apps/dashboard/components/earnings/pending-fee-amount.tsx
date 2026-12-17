import { formatUnits } from "viem"
import { Skeleton } from "@/components/ui/skeleton"
import { formatUsdc } from "@/lib/vaultatory/contract"

export function PendingFeeAmount({ amount, loading, showUnit = false }: {
    amount?: bigint | null; loading: boolean; showUnit?: boolean
}) {
    if (loading && amount === undefined) return <Skeleton className="ml-auto h-5 w-24" />
    if (amount == null) return <span className="text-muted-foreground">Unavailable</span>
    return <span title={`${formatUnits(amount, 6)} USDC`}>{formatUsdc(amount)}{showUnit ? " USDC" : ""}</span>
}
