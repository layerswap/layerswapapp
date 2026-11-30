'use client'
import { FC, ReactNode, useMemo, createContext, useContext } from "react"
import { WalletProvidersProvider } from "@/context/walletProviders";
import { useWalletProviderInits, WalletProviderWrappers } from "@layerswap/wallet-core";
import { WalletModalProvider } from "../WalletModal";
import { WidgetWalletListAdapters } from "../WalletComponents/walletListAdapters";
import type { WalletProvider, WalletProviderDescriptor, WalletWrapper } from "@layerswap/wallet-core/types"
import { isWalletProviderDescriptor } from "@layerswap/wallet-core/types"

/**
 * WalletsProviders - Dynamically renders wallet provider wrappers and runs
 * one-shot `init` lifecycles for providers that opt out of a React wrapper.
 *
 * Each entry in the array may be:
 * - a `WalletProvider`/`WalletWrapper` instance (eager — applied immediately)
 * - a `WalletProviderDescriptor` (lazy — passed through, hydrated by
 *   `DescriptorHydrationBoundary` upstream when the real provider is needed).
 *
 * Descriptors are filtered out before any consumer that requires runtime
 * provider data (`init`, `wrapper`, `createConnection`). They appear in the
 * list context so connector enumeration can see the descriptor id.
 */
const WalletsProviders: FC<{
    children: ReactNode,
    appName: string | undefined,
    walletProviders: (WalletProvider | WalletWrapper | WalletProviderDescriptor)[]
}> = ({ children, appName, walletProviders }) => {

    const realProviders = useMemo(
        () => walletProviders.filter((p): p is WalletProvider | WalletWrapper => !isWalletProviderDescriptor(p)),
        [walletProviders],
    );

    useWalletProviderInits(realProviders, appName)

    return (
        <WalletProvidersListContext.Provider value={walletProviders}>
            <WalletModalProvider>
                <WalletProviderWrappers
                    providers={realProviders}
                    appName={appName}
                >
                    <WidgetWalletListAdapters>
                        <WalletProvidersProvider walletProviders={walletProviders}>
                            {children}
                        </WalletProvidersProvider>
                    </WidgetWalletListAdapters>
                </WalletProviderWrappers>
            </WalletModalProvider>
        </WalletProvidersListContext.Provider>
    )
}

export default WalletsProviders

export const WalletProvidersListContext = createContext<(WalletProvider | WalletWrapper | WalletProviderDescriptor)[]>([])
export const useWalletProvidersList = () => useContext(WalletProvidersListContext)
