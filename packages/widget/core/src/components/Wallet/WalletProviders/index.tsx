'use client'
import { FC, ReactNode, createContext, useContext } from "react"
import { WalletProvidersRoot } from "@layerswap/wallet-core";
import type { WalletProviderEntry } from "@layerswap/wallet-core/types"
import { useSettingsState } from "@/context/settings";
import { AvailableSourceNetworkTypesPublisher, ConnectModalHost } from "@/context/walletProviders";
import { WalletModalProvider } from "../WalletModal";
import { WidgetWalletListAdapters } from "../WalletComponents/walletListAdapters";

/**
 * The wallet-core provider stack plus the widget's layers inside the registry.
 * `children` receives the providers with loaded descriptors swapped in.
 */
const WalletsProviders: FC<{
    children: (resolved: WalletProviderEntry[]) => ReactNode,
    appName: string | undefined,
    walletProviders: WalletProviderEntry[]
}> = ({ children, appName, walletProviders }) => {
    const { networks } = useSettingsState()
    return (
        <WalletProvidersRoot networks={networks} walletProviders={walletProviders} appName={appName} shell={WalletModalProvider}>
            {(resolved) => (
                <WalletProvidersListContext.Provider value={resolved}>
                    <WidgetWalletListAdapters>
                        <AvailableSourceNetworkTypesPublisher>
                            {children(resolved)}
                        </AvailableSourceNetworkTypesPublisher>
                        <ConnectModalHost />
                    </WidgetWalletListAdapters>
                </WalletProvidersListContext.Provider>
            )}
        </WalletProvidersRoot>
    )
}

export default WalletsProviders

export const WalletProvidersListContext = createContext<WalletProviderEntry[]>([])
export const useWalletProvidersList = () => useContext(WalletProvidersListContext)
