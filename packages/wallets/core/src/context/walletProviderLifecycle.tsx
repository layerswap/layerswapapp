"use client";
import type { LayerswapNetwork } from '@layerswap/widget-types';
import { createElement, useEffect, useMemo, useRef, type FC, type ReactNode } from "react";
import { isWalletProviderDescriptor, type WalletProviderDescriptor } from "@/types/wallet";
import type { WalletProvider, WalletWrapper } from "@/types/provider";
import { DescriptorHydrationBoundary, WalletProvidersRegistryProvider } from "./WalletProvidersRegistryProvider";

type InitializedProvider = WalletProvider | WalletWrapper
type ProviderEntry<Network extends LayerswapNetwork = LayerswapNetwork> = WalletProvider<Network> | WalletWrapper | WalletProviderDescriptor<Network>

function dispose(cleanup: (() => void) | undefined) {
    try {
        cleanup?.()
    } catch {
        // A failing provider cleanup must not block the others.
    }
}

/**
 * Runs each provider's `init` once per provider instance. Providers that stay
 * in the list keep their lifecycle while others are added or hydrated; removed
 * or replaced providers are disposed, and every provider is disposed on unmount.
 */
export function useWalletProviderInits(providers: InitializedProvider[], appName: string | undefined) {
    const cleanups = useRef(new Map<InitializedProvider, (() => void) | undefined>())

    useEffect(() => {
        const running = cleanups.current
        for (const [provider, cleanup] of running) {
            if (!providers.includes(provider)) {
                dispose(cleanup)
                running.delete(provider)
            }
        }
        for (const provider of providers) {
            const init = (provider as WalletWrapper).init
            if (running.has(provider) || typeof init !== 'function') {
                continue
            }
            const cleanup = init({ appName })
            running.set(provider, typeof cleanup === 'function' ? cleanup : undefined)
        }
        // appName is stable per host mount.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [providers])

    useEffect(() => () => {
        for (const cleanup of cleanups.current.values()) {
            dispose(cleanup)
        }
        cleanups.current.clear()
    }, [])
}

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
