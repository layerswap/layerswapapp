"use client";
import type { LayerswapNetwork } from '@layerswap/widget-types';
import { createElement, useMemo, type ComponentType, type FC, type ReactNode } from "react";
import { isWalletProviderDescriptor, type WalletProviderEntry } from "@/types/wallet";
import type { WalletProvider, WalletWrapper } from "@/types/provider";
import { DescriptorHydrationBoundary, WalletProvidersRegistryProvider } from "./WalletProvidersRegistryProvider";
import { useWalletProviderInits, type InitializedProvider } from "./useWalletProviderInits";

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
    shell: Shell,
    children,
}: {
    networks: Network[]
    walletProviders: WalletProviderEntry<Network>[]
    appName?: string
    /** Rendered above the provider wrappers, so its state survives a lazy provider adding one. */
    shell?: ComponentType<{ children: ReactNode }>
    /** Rendered inside the registry; a function receives the providers with loaded descriptors swapped in. */
    children: ReactNode | ((resolved: WalletProviderEntry<Network>[]) => ReactNode)
}) {
    return (
        <DescriptorHydrationBoundary walletProviders={walletProviders}>
            {(resolved) => {
                const stack = (
                    <ResolvedWalletProviders networks={networks} walletProviders={resolved} appName={appName}>
                        {typeof children === "function" ? children(resolved) : children}
                    </ResolvedWalletProviders>
                )
                return Shell ? <Shell>{stack}</Shell> : stack
            }}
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
    walletProviders: WalletProviderEntry<Network>[]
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
