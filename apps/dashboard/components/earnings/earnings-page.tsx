import { SWRConfig } from "swr"
import { LoadingFallback } from "@/components/ui/loading-fallback"
import { DashboardShell } from "@/components/shell"
import { ClaimProvider } from "@/components/claim/claim-page"
import { UserType, useAuthState } from "@/context/auth"
import { TrackedAddressTable } from "./tracked-address-table"

export default function EarningsPage() {
    const { email, userType } = useAuthState()
    if (userType !== UserType.AuthenticatedUser || !email) return <LoadingFallback isLoading />
    return (
        <SWRConfig key={email} value={{ provider: () => new Map(), revalidateOnFocus: true }}>
            <DashboardShell className="container mx-auto max-w-6xl gap-6 pb-8">
                <div className="grid gap-2">
                    <h1 className="text-2xl font-medium tracking-tight">Earnings</h1>
                    <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                        View earnings for your fee recipient addresses.
                    </p>
                </div>
                <ClaimProvider><TrackedAddressTable /></ClaimProvider>
            </DashboardShell>
        </SWRConfig>
    )
}
