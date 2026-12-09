import { Network } from "@layerswap/widget-types";
import { TransferProvider, TransferProps } from "@layerswap/widget-types";
import { sendTransaction, Config } from '@wagmi/core'
import { toTransferError } from "./toTransferError"
import { resolveWalletConnector } from '../service/resolveWalletConnector'
import { normalizeWalletErrorCode } from '@layerswap/wallet-core/errors'

type TransactionBuilder = (params: TransferProps) => Promise<any>

export function createEVMTransferProvider(
    config: Config,
    supportsNetwork: (network: Network) => boolean,
    buildTransaction: TransactionBuilder
): TransferProvider {
    return {
        supportsNetwork,

        async executeTransfer(params: TransferProps): Promise<string> {
            const { selectedWallet } = params
            let walletRequestStarted = false

            try {
                const tx = await buildTransaction(params)
                const connector = resolveWalletConnector(config, selectedWallet)
                walletRequestStarted = true
                const hash = await sendTransaction(config, { ...tx, connector })

                if (hash) {
                    return hash
                }

                throw new Error("No transaction hash returned")
            } catch (error) {
                const transferError = toTransferError(error)
                if (walletRequestStarted && normalizeWalletErrorCode(transferError) === 'network_error') {
                    transferError.walletRpcFailure = true
                }
                throw transferError
            }
        }
    }
}
