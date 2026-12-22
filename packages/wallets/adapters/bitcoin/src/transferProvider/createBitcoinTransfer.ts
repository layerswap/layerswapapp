import { TransferProvider, TransferProps, NetworkType, LayerswapNetwork } from "@layerswap/widget-types";
import { getAccount } from '@bigmi/client'
import { JsonRpcClient, isTestnetApi } from "@layerswap/utils";
import { sendTransaction } from "./sendTransaction"
import { bitcoinSatoshis } from "../bitcoinAmount"
import { toTransferError } from "./toTransferError"
import { getBitcoinConfig } from "../service/getBitcoinConfig"
import { connectedPublicKey } from "../service/connectedPublicKey"

export function createBitcoinTransfer(): TransferProvider {
    return {
        supportsNetwork(network: LayerswapNetwork): boolean {
            return network.type === NetworkType.Bitcoin
        },

        async executeTransfer(params: TransferProps): Promise<string> {
            const { amount, depositAmount, callData, depositAddress, network } = params

            if (!depositAddress) {
                throw new Error("Deposit address not provided")
            }

            const config = getBitcoinConfig()
            const account = getAccount(config)
            const connector = account.connector
            if (!connector) {
                throw new Error("No Bitcoin connector found")
            }

            const rpcClient = new JsonRpcClient(network.node_url)
            const isTestnet = isTestnetApi()

            try {
                const txHash = await sendTransaction({
                    amount: bitcoinSatoshis(amount, depositAmount),
                    onWalletPrompt: params.onWalletPrompt,
                    depositAddress,
                    userAddress: params.selectedWallet.address,
                    publicKey: connectedPublicKey(params.selectedWallet.address),
                    isTestnet,
                    rpcClient,
                    callData,
                    connector,
                })

                return txHash
            } catch (error) {
                throw toTransferError(error)
            }
        }
    }
}
