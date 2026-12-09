import { TransferProvider, TransferProps, LayerswapNetwork } from "@layerswap/widget-types";
import { sendTransaction, Config } from '@wagmi/core'
import { toTransferError } from "./toTransferError"
import { resolveWalletConnector } from '../service/resolveWalletConnector'
import { describeMetaMaskUnauthorized, recoverMetaMaskAuthorization, rememberMetaMaskUnauthorized } from './metaMaskAuthorization'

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
                const authorization = { chainId: Number(params.network.chain_id), account: selectedWallet.address as `0x${string}` }
                const authorizationRenewed = await recoverMetaMaskAuthorization(connector, authorization)
                const tx = await buildTransaction(params)
                params.onWalletPrompt?.()
                let hash: string
                try {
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
                throw toTransferError(error)
            }
        }
    }
}
