import { LayerswapConnect, THEME_COLORS, fromViemChain, useLayerswapConnect } from "@layerswap/ui-kit"
import { isMobile } from "@layerswap/utils"
import { createEVMProvider, createHiddenWalletConnectConnector } from "@layerswap/wallet-evm/base"
import { useTheme } from "next-themes"
import { base } from "viem/chains"
import { createConfig, http, useAccount, useConnectors, type Config, type CreateConnectorFn } from "wagmi"
import { injected, walletConnect } from "wagmi/connectors"
import { cn } from "@/lib/utils"
import { claimSettings } from "@/lib/vaultatory/settings"

const chains = [fromViemChain(base)]
const lightTheme = { ...THEME_COLORS.light, primary: { ...THEME_COLORS.light.primary!, DEFAULT: "20, 71, 230" } }
const darkTheme = { ...THEME_COLORS.default, primary: { ...THEME_COLORS.default.primary!, DEFAULT: "142, 197, 255" } }

function createClaimWallets() {
    const projectId = claimSettings?.projectId
    const metadata = {
        name: "Layerswap",
        description: "Claim your allocated USDC on Base",
        url: window.location.origin,
        icons: [`${window.location.origin}${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/favicon/apple-touch-icon.png`],
    }
    const connectors: CreateConnectorFn[] = "ethereum" in window ? [injected()] : []
    if (projectId) {
        // Layerswap renders desktop QR codes and uses a separate session for wallet-specific links.
        connectors.push(
            walletConnect({ projectId, metadata, showQrModal: isMobile(), customStoragePrefix: "walletConnect" }),
            createHiddenWalletConnectConnector({ projectId }),
        )
    }

    const config: Config = createConfig({
        chains: [base],
        multiInjectedProviderDiscovery: true,
        connectors,
        transports: { [base.id]: http(claimSettings?.rpcUrl, { timeout: 15_000, retryCount: 1 }) },
    })
    const walletProviders = [createEVMProvider({
        wagmiConfig: config,
        walletConnectConfigs: projectId ? { projectId, ...metadata } : undefined,
    })]
    return { config, walletProviders }
}

// The EVM adapter retains its first config across client-side navigation between claim and earnings.
let browserWallets: ReturnType<typeof createClaimWallets> | undefined

export function getClaimWallets() {
    if (!browserWallets) {
        browserWallets = createClaimWallets()
    }
    return browserWallets
}

export function ClaimConnect({ disabled }: { disabled: boolean }) {
    const { resolvedTheme } = useTheme()
    const { isReconnecting } = useAccount()
    const { wallets } = useLayerswapConnect()
    const connectors = useConnectors()
    if (!connectors.length) {
        return <span role="status" className="text-sm text-muted-foreground">No browser wallet detected</span>
    }

    return (
        <fieldset
            disabled={disabled || isReconnecting}
            className={cn(
                "w-52 text-sm disabled:opacity-50",
                // Leave room for the stacked wallet icons in the narrow header.
                wallets.length > 1 && "[&_button]:pl-17! [&_button]:pr-1!",
            )}
        >
            <LayerswapConnect
                mode="modal"
                appName="Layerswap"
                chains={chains}
                walletProviders={getClaimWallets().walletProviders}
                theme={resolvedTheme === "light" ? lightTheme : darkTheme}
            />
        </fieldset>
    )
}
