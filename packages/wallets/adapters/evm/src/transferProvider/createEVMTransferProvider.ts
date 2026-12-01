import { Network } from "@layerswap/widget-types";
import { TransferProvider, TransferProps } from "@layerswap/widget-types";
import { sendTransaction, Config } from '@wagmi/core'
import { toTransferError } from "./toTransferError"
import { resolveWalletConnector } from '../service/resolveWalletConnector'
import { describeMetaMaskUnauthorized, recoverMetaMaskAuthorization, rememberMetaMaskUnauthorized } from './metaMaskAuthorization'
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
                const connector = resolveWalletConnector(config, selectedWallet)
                const authorization = { chainId: Number(params.network.chain_id), account: selectedWallet.address as `0x${string}` }
                const authorizationRenewed = await recoverMetaMaskAuthorization(connector, authorization)
                const tx = await buildTransaction(params)
                let hash: string
                try {
                    walletRequestStarted = true
                    hash = await sendTransaction(config, { ...tx, connector })
                } catch (error) {
                    if (rememberMetaMaskUnauthorized(connector, authorization, error)) {
                        throw await describeMetaMaskUnauthorized(connector, authorization, authorizationRenewed, error)
                    }
                    throw error
                }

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
