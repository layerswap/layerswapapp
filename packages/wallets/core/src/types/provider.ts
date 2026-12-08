import type { AddressUtilsProvider } from '@layerswap/utils';
import type { InternalConnector, LayerswapNetwork, NetworkType } from '@layerswap/widget-types';
import { TransferProvider } from '@layerswap/widget-types';
import { BalanceProvider } from '@layerswap/widget-types';
import { GasProvider } from '@layerswap/widget-types';
import { NftProvider } from '@layerswap/widget-types';
import { ContractAddressCheckerProvider } from '@layerswap/widget-types';
import { RpcHealthCheckProvider } from '@layerswap/widget-types';
import { ExtendedRouteProvider } from '@layerswap/widget-types';
import { GaslessProvider } from '@layerswap/widget-types';
import type { WalletConnectionProviderProps, WalletConnectionStore, MultiStepHandler } from './wallet';

export type WalletModalConnector = InternalConnector & {
    qr?: ({
        state: 'loading',
        value: undefined,
        deepLink?: undefined
    } | {
        state: 'fetched',
        value: string,
        deepLink?: string
    });
    showQrCode?: boolean
    variants?: InternalConnector[]
    isRecent?: boolean
}

export type WalletWrapperProps = {
    children?: import('react').ReactNode
    appName?: string
}

export type WalletInitContext = {
    appName?: string
}

export type WalletWrapper = {
    id: string,
    /**
     * Optional React-tree wrapper. Use this only when the wallet integrates
     * with an upstream React-only library that needs to live in the tree
     * (e.g. `<TonConnectUIProvider>`, `<StarknetConfig>`). Packages with no
     * such dependency should use `init` instead.
     */
    wrapper?: React.ComponentType<WalletWrapperProps>,
    /**
     * Optional one-shot lifecycle. Called once when LayerswapProvider mounts.
     * Return a dispose function to run on unmount. Use this in place of
     * `wrapper` whenever the package does not need to inject React context
     * for its children.
     */
    init?: (ctx: WalletInitContext) => (() => void) | void,
}

export type WalletProvider<Network extends LayerswapNetwork = LayerswapNetwork> = WalletWrapper & {
    /**
     * Vanilla external-store factory for connection state. Replaces the old
     * `walletConnectionProvider` hook field. Called once per provider, NOT
     * during render.
     */
    createConnection: (props: WalletConnectionProviderProps<Network>) => WalletConnectionStore<Network>,
    /** `createConnection` fails unless the host's networks include one of these types. */
    requiresNetworkTypes?: readonly NetworkType[],
    addressProvider?: AddressUtilsProvider,
    nftProvider?: NftProvider | NftProvider[],
    gasProvider?: GasProvider | GasProvider[],
    balanceProvider?: BalanceProvider | BalanceProvider[],
    transferProvider?: (() => TransferProvider) | (() => TransferProvider)[],
    gaslessProvider?: (() => GaslessProvider) | (() => GaslessProvider)[],
    contractAddressProvider?: ContractAddressCheckerProvider | ContractAddressCheckerProvider[],
    rpcHealthCheckProvider?: RpcHealthCheckProvider | RpcHealthCheckProvider[],
    extendedRouteProvider?: ExtendedRouteProvider | ExtendedRouteProvider[],
}

export type WalletProviderModule = {
    id: string,
    balanceProvider?: BalanceProvider,
    gasProvider?: GasProvider,
    multiStepHandler?: MultiStepHandler,
}

export type BaseWalletProviderConfig<Network extends LayerswapNetwork = LayerswapNetwork> = {
    /**
     * Optional custom connection-store factory. Replaces the previous
     * hook-shaped `customHook` field. Implementations build their own
     * external store (typically via `createConnectionStore` from the widget).
     */
    customConnection?: (props: WalletConnectionProviderProps<Network>) => WalletConnectionStore<Network>
    balanceProviders?: BalanceProvider | BalanceProvider[]
    gasProviders?: GasProvider | GasProvider[]
    transferProviders?: (() => TransferProvider) | (() => TransferProvider)[]
    gaslessProviders?: (() => GaslessProvider) | (() => GaslessProvider)[]
    contractAddressProviders?: ContractAddressCheckerProvider | ContractAddressCheckerProvider[]
    rpcHealthCheckProviders?: RpcHealthCheckProvider | RpcHealthCheckProvider[]
}
