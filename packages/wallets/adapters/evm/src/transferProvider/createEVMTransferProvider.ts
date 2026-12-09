import { TransferProvider, TransferProps, LayerswapNetwork } from "@layerswap/widget-types";
import { sendTransaction, Config } from '@wagmi/core'
import { toTransferError } from "./toTransferError"
import { resolveWalletConnector } from '../service/resolveWalletConnector'
import { describeMetaMaskUnauthorized, getAuthorizationSession, recoverMetaMaskAuthorization, rememberMetaMaskUnauthorized } from './metaMaskAuthorization'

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
                const session = getAuthorizationSession(connector)
                const authorization = { chainId: Number(params.network.chain_id), account: selectedWallet.address as `0x${string}` }
                const authorizationRenewed = await recoverMetaMaskAuthorization(connector, authorization, session)
                const tx = await buildTransaction(params)
                const liveConnector = resolveWalletConnector(config, selectedWallet)
                if (liveConnector.uid !== connector.uid || getAuthorizationSession(liveConnector) !== session) {
                    throw Object.assign(new Error('The selected wallet connection changed. Please try again.'), { code: 4900 })
                }
                params.onWalletPrompt?.()
                let hash: string
                try {
                    // Temporary local simulation: fail only the first MetaMask send in this tab.
                    if (
                        process.env.NODE_ENV === 'development'
                        && liveConnector.id === 'metaMaskSDK'
                        && typeof window !== 'undefined'
                        && window.sessionStorage.getItem('layerswap:metamask-4100-simulated') !== '1'
                    ) {
                        window.sessionStorage.setItem('layerswap:metamask-4100-simulated', '1')
                        throw Object.assign(new Error('Simulated MetaMask unauthorized request'), { code: 4100 })
                    }
                    hash = await sendTransaction(config, { ...tx, connector: liveConnector })
                } catch (error) {
                    if (rememberMetaMaskUnauthorized(connector, authorization, error, session)) {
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
