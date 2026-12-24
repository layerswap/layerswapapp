import { useState } from "react"
import { LayerswapConnect, fromViemChain } from "@layerswap/ui-kit"
import { createEVMProvider } from "@layerswap/wallet-evm/base"
import { base } from "viem/chains"
import { claimSettings } from "@/lib/vaultatory/settings"
import { walletTheme } from "./wallet-theme"

const chains = [fromViemChain(base)]

function createWalletProviders() {
    const projectId = claimSettings?.projectId
    if (!projectId) {
        return [createEVMProvider()]
    }
    const { origin } = window.location
    return [createEVMProvider({
        walletConnectConfigs: {
            projectId,
            name: "Layerswap",
            description: "Claim your allocated USDC on Base",
            url: origin,
            icons: [`${origin}${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/favicon/apple-touch-icon.png`],
        },
    })]
}

export function ClaimConnect({ disabled }: { disabled: boolean }) {
    const [walletProviders] = useState(createWalletProviders)

    return (
        <fieldset
            disabled={disabled}
            className="w-fit whitespace-nowrap text-sm disabled:opacity-50"
        >
            <LayerswapConnect
                mode="modal"
                appName="Layerswap"
                chains={chains}
                walletProviders={walletProviders}
                theme={walletTheme}
            />
        </fieldset>
    )
}
