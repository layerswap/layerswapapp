import type { WalletConnectionStore, WalletConnectionProviderProps } from "@layerswap/wallet-core/types"
import type { WalletProvider, WalletInitContext, BaseWalletProviderConfig } from "@layerswap/wallet-core/types"
import { LazyBalanceProvider } from "@layerswap/widget-types";
import { KnownInternalNames } from "@layerswap/utils";
import { type NetworkWithTokens } from "@layerswap/widget-types";
import { TronGasProvider } from "./tronGasProvider"
import { createTronTransfer } from "./transferProvider/createTronTransfer"
import { createTronConnection } from "./service/createTronConnection"
import { retryInitOnModalOpen } from "@layerswap/wallet-core/chunkLoadRecovery"
import { initTronProvider } from "./init"
import { id } from "./constants"

export type TronProviderConfig<Network = NetworkWithTokens> = BaseWalletProviderConfig<Network>

// The literal id in the return type lets `defineWalletDescriptor` in
// `@layerswap/wallets` verify it matches the descriptor id at compile time.
export function createTronProvider<Network = NetworkWithTokens>(
    config: TronProviderConfig<Network> = {},
): WalletProvider<Network> & { id: typeof id } {
    const {
        customConnection,
        balanceProviders,
        gasProviders,
        transferProviders,
    } = config

    const init = (_ctx: WalletInitContext) => {
        initTronProvider()
        return retryInitOnModalOpen(initTronProvider)
    }

    const createConnection = (props: WalletConnectionProviderProps<Network>): WalletConnectionStore<Network> => {
        initTronProvider()
        if (customConnection) {
            return customConnection(props)
        }
        return createTronConnection(props)
    }

    const defaultBalanceProviders = [
        new LazyBalanceProvider(
            (n) => KnownInternalNames.Networks.TronMainnet.includes(n.name),
            () => import("./tronBalanceProvider").then(m => new m.TronBalanceProvider())
        )
    ]
    const finalBalanceProviders = balanceProviders !== undefined
        ? (Array.isArray(balanceProviders) ? balanceProviders : [balanceProviders])
        : defaultBalanceProviders

    const defaultGasProviders = [new TronGasProvider()]
    const finalGasProviders = gasProviders !== undefined
        ? (Array.isArray(gasProviders) ? gasProviders : [gasProviders])
        : defaultGasProviders

    const defaultTransferProviders = [createTronTransfer]
    const finalTransferProviders = transferProviders !== undefined
        ? (Array.isArray(transferProviders) ? transferProviders : [transferProviders])
        : defaultTransferProviders

    return {
        id,
        init,
        createConnection,
        gasProvider: finalGasProviders,
        balanceProvider: finalBalanceProviders,
        transferProvider: finalTransferProviders,
        swapPrerequisiteProvider: config.swapPrerequisiteProviders,
    }
}

export { createTronConnection } from "./service/createTronConnection"
export { useTronStore } from "./service/tronStore"
export { tronAdapterManager } from "./service/tronAdapterManager"
