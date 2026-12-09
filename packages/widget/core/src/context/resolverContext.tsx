import React, { createContext, useContext, useEffect, useMemo } from "react";
import { NftProvider, BalanceProvider, GasProvider, TransferProvider, ContractAddressCheckerProvider, RpcHealthCheckProvider, GaslessProvider } from "@layerswap/widget-types";
import type { WalletProvider, WalletProviderEntry } from "@layerswap/wallet-core/types"
import { isWalletProviderDescriptor } from "@layerswap/wallet-core/types"
import { resolverService } from "@/lib/resolvers/resolverService";
import { GasResolver } from "@/lib/gases/gasResolver";
import { setExtendedRouteProviders } from "@/lib/extendedRoutes";
import { ExtendedRouteProvider } from "@layerswap/widget-types";

const GasResolverContext = createContext<GasResolver | null>(null)
export const useGasResolver = () => useContext(GasResolverContext)

export const isWalletProviderWithResolvers = (
    p: WalletProviderEntry
): p is WalletProvider =>
    !isWalletProviderDescriptor(p) && 'createConnection' in p

export const extractExtendedRouteProviders = (
    providers: WalletProviderEntry[]
): ExtendedRouteProvider[] =>
    providers
        .filter(isWalletProviderWithResolvers)
        .flatMap(p => p.extendedRouteProvider ?? [])

export const ResolverProviders: React.FC<React.PropsWithChildren<{
    walletProviders: WalletProviderEntry[]
}>> = ({
    children,
    walletProviders
}) => {

        // Descriptors carry no resolvers; they re-enter this list as real
        // providers after `loadProvider()` resolves and `LayerswapProvider`
        // swaps them in.
        const realProviders: WalletProvider[] = useMemo(
            () => walletProviders.filter(isWalletProviderWithResolvers),
            [walletProviders],
        );

        const transferProviders: TransferProvider[] = useMemo(() => realProviders
            .map(provider => provider.transferProvider)
            .flat()
            .filter((provider): provider is (() => TransferProvider) => Boolean(provider))
            .map(provider => provider()),
            [realProviders]);

        const gaslessProviders: GaslessProvider[] = useMemo(() => realProviders
            .map(provider => provider.gaslessProvider)
            .flat()
            .filter((provider): provider is (() => GaslessProvider) => Boolean(provider))
            .map(provider => provider()),
            [realProviders]);

        const contractAddressProviders: ContractAddressCheckerProvider[] = useMemo(() => realProviders
            .map(provider => provider.contractAddressProvider)
            .flat()
            .filter((provider): provider is ContractAddressCheckerProvider => Boolean(provider)),
            [realProviders]);

        const rpcHealthCheckProviders: RpcHealthCheckProvider[] = useMemo(() => realProviders
            .map(provider => provider.rpcHealthCheckProvider)
            .flat()
            .filter((provider): provider is RpcHealthCheckProvider => Boolean(provider)),
            [realProviders]);

        const balanceProviders: BalanceProvider[] = useMemo(() => realProviders
            .map(provider => provider.balanceProvider)
            .flat()
            .filter((provider): provider is BalanceProvider => Boolean(provider)),
            [realProviders]);

        const gasResolver = useMemo(() => new GasResolver(realProviders
            .map(provider => provider.gasProvider)
            .flat()
            .filter((provider): provider is GasProvider => Boolean(provider))),
            [realProviders]);

        const nftProviders: NftProvider[] = useMemo(() => realProviders
            .map(provider => provider.nftProvider)
            .flat()
            .filter((provider): provider is NftProvider => Boolean(provider)),
            [realProviders]);

        // No ready-signal here: components gating on provider availability use
        // `useWalletProvidersReady()`, which tracks the wallet-connection
        // registry they actually read (see `WalletProvidersProvider`).
        useEffect(() => {
            resolverService.setProviders(balanceProviders, gasResolver, nftProviders, transferProviders, contractAddressProviders, rpcHealthCheckProviders, gaslessProviders)

            setExtendedRouteProviders(extractExtendedRouteProviders(walletProviders))
        }, [walletProviders, balanceProviders, gasResolver, nftProviders, transferProviders, contractAddressProviders, rpcHealthCheckProviders, gaslessProviders]);

        return <GasResolverContext.Provider value={gasResolver}>{children}</GasResolverContext.Provider>;
    };
