"use client";
import type { LayerswapNetwork } from '@layerswap/widget-types';
import { createElement, useMemo, type FC, type ReactNode } from "react";
import { isWalletProviderDescriptor, type WalletProviderDescriptor } from "@/types/wallet";
import type { WalletProvider, WalletWrapper } from "@/types/provider";
import { DescriptorHydrationBoundary, WalletProvidersRegistryProvider } from "./WalletProvidersRegistryProvider";
import { useWalletProviderInits, type InitializedProvider } from "./useWalletProviderInits";

type ProviderEntry<Network extends LayerswapNetwork = LayerswapNetwork> = WalletProvider<Network> | WalletWrapper | WalletProviderDescriptor<Network>

/** Nests each provider's optional React `wrapper` around `children`. */
export const WalletProviderWrappers: FC<{
    providers: WalletWrapper[],
    children: ReactNode,
    appName: string | undefined
}> = ({ providers, children, appName }) => {
    const nest = (remaining: WalletWrapper[], inner: ReactNode): ReactNode => {
        if (remaining.length === 0) return inner
        const [current, ...rest] = remaining
        if (!current.wrapper) return nest(rest, inner)
        return createElement(current.wrapper, { children: nest(rest, inner), appName })
    }
    return <>{nest(providers, children)}</>
}

/**
 * The full wallet stack for a host outside the widget: lazy descriptor
 * hydration, provider `init` lifecycles, provider wrappers, and the registry.
 */
export function WalletProvidersRoot<Network extends LayerswapNetwork = LayerswapNetwork>({
    networks,
    walletProviders,
    appName,
    children,
}: {
    networks: Network[]
    walletProviders: ProviderEntry<Network>[]
    appName?: string
    children: ReactNode
}) {
    return (
        <DescriptorHydrationBoundary walletProviders={walletProviders}>
            {(resolved) => (
                <ResolvedWalletProviders networks={networks} walletProviders={resolved} appName={appName}>
                    {children}
                </ResolvedWalletProviders>
            )}
        </DescriptorHydrationBoundary>
    )
}

function ResolvedWalletProviders<Network extends LayerswapNetwork>({
    networks,
    walletProviders,
    appName,
    children,
}: {
    networks: Network[]
    walletProviders: ProviderEntry<Network>[]
    appName?: string
    children: ReactNode
}) {
    const realProviders = useMemo(
        () => walletProviders.filter((p): p is WalletProvider<Network> | WalletWrapper => !isWalletProviderDescriptor(p)),
        [walletProviders],
    )
    useWalletProviderInits(realProviders as InitializedProvider[], appName)
    return (
        <WalletProviderWrappers providers={realProviders} appName={appName}>
            <WalletProvidersRegistryProvider networks={networks} walletProviders={walletProviders}>
                {children}
            </WalletProvidersRegistryProvider>
        </WalletProviderWrappers>
    )
}
