import { NetworkType, type WalletConnectConfig } from '@layerswap/widget-types';
import type { WalletConnectionStore, WalletConnectionProviderProps } from "@layerswap/wallet-core/types"
import type { WalletProvider, WalletInitContext, BaseWalletProviderConfig } from "@layerswap/wallet-core/types"
import { type NetworkWithTokens } from "@layerswap/widget-types";
import { LazyGasProvider } from "@layerswap/widget-types";
import { SolanaBalanceProvider } from "./svmBalanceProvider"
import { createSvmTransfer } from "./transferProvider/createSvmTransfer"
import { createSvmConnection } from "./service/createSvmConnection"
import { retryInitOnModalOpen } from "@layerswap/wallet-core/chunkLoadRecovery"
import { initSvmProvider } from "./init"
import { id } from "./constants"

export type { WalletConnectConfig }

export type SVMProviderConfig<Network = NetworkWithTokens> = BaseWalletProviderConfig<Network> & {
    walletConnectConfigs?: WalletConnectConfig
}

// The literal id in the return type lets `defineWalletDescriptor` in
// `@layerswap/wallets` verify it matches the descriptor id at compile time.
export function createSVMProvider<Network = NetworkWithTokens>(
    config: SVMProviderConfig<Network> = {},
): WalletProvider<Network> & { id: typeof id } {
    const {
        walletConnectConfigs,
        customConnection,
        balanceProviders,
        gasProviders,
        transferProviders,
    } = config

    const init = (_ctx: WalletInitContext) => {
        initSvmProvider({ walletConnectConfigs })
        return retryInitOnModalOpen(() => initSvmProvider({ walletConnectConfigs }))
    }

    const createConnection = (props: WalletConnectionProviderProps<Network>): WalletConnectionStore<Network> => {
        initSvmProvider({ walletConnectConfigs })
        if (customConnection) {
            return customConnection(props)
        }
        return createSvmConnection(props)
    }

    const defaultBalanceProviders = [new SolanaBalanceProvider()]
    const finalBalanceProviders = balanceProviders !== undefined
        ? (Array.isArray(balanceProviders) ? balanceProviders : [balanceProviders])
        : defaultBalanceProviders

    const defaultGasProviders = [
        new LazyGasProvider(
            (n) => n.type === NetworkType.Solana,
            () => import("./svmGasProvider").then(m => new m.SolanaGasProvider())
        )
    ]
    const finalGasProviders = gasProviders !== undefined
        ? (Array.isArray(gasProviders) ? gasProviders : [gasProviders])
        : defaultGasProviders

    const defaultTransferProviders = [createSvmTransfer]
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

export { createSvmConnection } from "./service/createSvmConnection"
export { useSvmStore } from "./service/svmStore"
export { svmAdapterManager } from "./service/svmAdapterManager"
export { solanaWalletConnectChain, registerSolanaWalletConnectChain } from './constants'
