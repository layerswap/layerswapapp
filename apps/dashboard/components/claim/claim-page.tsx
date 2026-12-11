import { useState, type ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { createConfig, http, WagmiProvider } from "wagmi"
import { getPublicClient } from "wagmi/actions"
import { walletConnect } from "wagmi/connectors"
import { base } from "viem/chains"
import { claimSettings } from "@/lib/vaultatory/settings"
import { ClaimShell } from "./claim-shell"
import { ClaimWallet } from "./claim-wallet"

let browserConfig: ReturnType<typeof createConfig> | undefined

function getBrowserConfig() {
    if (browserConfig) return browserConfig
    const settings = claimSettings
    browserConfig = createConfig({
        chains: [base],
        multiInjectedProviderDiscovery: true,
        connectors: settings?.projectId ? [walletConnect({
            projectId: settings.projectId,
            showQrModal: true,
            metadata: {
                name: "Layerswap", description: "Claim your allocated USDC on Base",
                url: window.location.origin,
                icons: [`${window.location.origin}${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/favicon/apple-touch-icon.png`],
            },
        })] : [],
        transports: { [base.id]: http(settings?.rpcUrl, { timeout: 15_000, retryCount: 1 }) },
    })
    return browserConfig
}

export function ClaimProvider({ children }: { children: ReactNode }) {
    const [queryClient] = useState(() => new QueryClient())
    const [config] = useState(getBrowserConfig)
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
    return <ClaimProvider><ClaimWallet settings={claimSettings} client={getPublicClient(getBrowserConfig())!} /></ClaimProvider>
}
