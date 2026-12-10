import { TransferProvider, TransferProps, LayerswapNetwork } from "@layerswap/widget-types";
import { sendTransaction, Config } from '@wagmi/core'
import { toTransferError } from "./toTransferError"
import { resolveWalletConnector } from '../service/resolveWalletConnector'
import { getWalletCapabilityService } from './walletCapabilities'

type TransactionBuilder = (params: TransferProps) => Promise<any>

export function createEVMTransferProvider(
    config: Config,
    supportsNetwork: (network: LayerswapNetwork) => boolean,
    buildTransaction: TransactionBuilder
): TransferProvider {
    return {
        supportsNetwork,

        async executeTransfer(params: TransferProps): Promise<string> {
            const { selectedWallet } = params

            try {
                const connector = resolveWalletConnector(config, selectedWallet)
                const connections = getWalletCapabilityService(config)
                const connectionVersion = connections.getConnectionVersion(connector.uid)
                const tx = await buildTransaction(params)
                const liveConnector = resolveWalletConnector(config, selectedWallet)
                if (liveConnector !== connector || connections.getConnectionVersion(liveConnector.uid) !== connectionVersion) {
                    throw Object.assign(new Error('The selected wallet connection changed. Please try again.'), { code: 4900 })
                }
                params.onWalletPrompt?.()
                const hash = await sendTransaction(config, { ...tx, connector: liveConnector })

                if (hash) {
                    return hash
                }

                throw new Error("No transaction hash returned")
            } catch (error) {
                throw toTransferError(error)
            }
        }
    }
}
