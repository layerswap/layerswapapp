import { useState, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { WagmiProvider } from "wagmi"
import { getPublicClient } from "wagmi/actions"
import { claimSettings } from "@/lib/vaultatory/settings"
import { getClaimWallets } from "./claim-connect"
import { ClaimShell } from "./claim-shell"
import { ClaimWallet } from "./claim-wallet"

export function ClaimProvider({ children }: { children: ReactNode }) {
    const [queryClient] = useState(() => new QueryClient())
    const { config } = getClaimWallets()
    return (
        <WagmiProvider config={config}>
            <QueryClientProvider client={queryClient}>
                {children}
            </QueryClientProvider>
        </WagmiProvider>
    )
}

export default function ClaimPage() {
    if (!claimSettings) return (
        <ClaimShell>
            <div role="status" className="rounded-3xl border p-6">
                <h2 className="font-medium">Claims are currently unavailable</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Please check back later. Your on-chain allocation is unaffected.</p>
            </div>
        </ClaimShell>
    )
    return <ClaimProvider><ClaimWallet settings={claimSettings} client={getPublicClient(getClaimWallets().config)!} /></ClaimProvider>
}
