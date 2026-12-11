import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { createConfig, http, WagmiProvider } from "wagmi"
import { walletConnect } from "wagmi/connectors"
import { createPublicClient } from "viem"
import { base } from "viem/chains"
import { claimSettings, type ClaimSettings } from "@/lib/vaultatory/settings"
import { ClaimShell } from "./claim-shell"
import { ClaimWallet } from "./claim-wallet"

// Config construction installs connector listeners. Share it across strict-mode
// initializer calls and route remounts; this module is loaded only in the browser.
let browserConfig: ReturnType<typeof createConfig> | undefined
function getBrowserConfig(settings: ClaimSettings) {
    if (browserConfig) return browserConfig
    browserConfig = createConfig({
        chains: [base],
        // EIP-6963 discovers installed browser wallets alongside WalletConnect.
        multiInjectedProviderDiscovery: true,
        connectors: [walletConnect({
            projectId: settings.projectId,
            showQrModal: true,
            metadata: {
                name: "Layerswap", description: "Claim your allocated USDC on Base",
                url: window.location.origin,
                icons: [`${window.location.origin}${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/favicon/apple-touch-icon.png`],
            },
        })],
        transports: { [base.id]: http(settings.rpcUrl, { timeout: 15_000, retryCount: 1 }) },
    })
    return browserConfig
}

function ConfiguredClaims({ settings }: { settings: ClaimSettings }) {
    const [queryClient] = useState(() => new QueryClient())
    const [client] = useState(() => createPublicClient({ transport: http(settings.rpcUrl, { timeout: 15_000, retryCount: 1 }) }))
    const [config] = useState(() => getBrowserConfig(settings))
    return (
        <WagmiProvider config={config}>
            <QueryClientProvider client={queryClient}>
                <ClaimWallet settings={settings} client={client} />
            </QueryClientProvider>
        </WagmiProvider>
    )
}

export default function ClaimPage() {
    if (!claimSettings) return (
        <ClaimShell>
            <div role="status" className="rounded-2xl border p-6">
                <h2 className="font-medium">Claims are currently unavailable</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">Please check back later. Your on-chain allocation is unaffected.</p>
            </div>
        </ClaimShell>
    )
    return <ConfiguredClaims settings={claimSettings} />
}
