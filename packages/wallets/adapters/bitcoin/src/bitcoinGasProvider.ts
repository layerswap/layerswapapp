import { bitcoinMemo } from "./transferProvider/bitcoinMemo.js";
import { bitcoinSatoshis } from "./bitcoinAmount.js";
import { connectedPublicKey } from "./service/connectedPublicKey.js";
import { estimateBitcoinFees } from "./transferProvider/transactionBuilder/buildPsbt.js";
import { ErrorHandler, NetworkType, type LayerswapNetwork, type GasProps, type GasWithToken, type GasProvider } from "@layerswap/widget-types";
import { isTestnetApi } from "@layerswap/utils";

export class BitcoinGasProvider implements GasProvider {
    supportsNetwork(network: LayerswapNetwork): boolean {
        return network.type === NetworkType.Bitcoin
    }

    async getGas({ address, network, recipientAddress, amount = 0n, depositAmount, callData }: GasProps): Promise<GasWithToken | undefined> {
        if (!network?.token) throw new Error("No native token provided")
        if (!address) throw new Error("No address provided")

        const version = isTestnetApi() ? 'testnet' : 'mainnet';
        const bitcoinAddress = recipientAddress || (version === 'testnet'
            ? 'tb1q5dc7f552h57tfepls66tgkta8wwjpha3ktw45s'
            : 'bc1plxa9q77gz9r33g8pd4c2ygzezchjffuedtzdrkclyceseyw8v80qasmquf');

        try {
            const hexMemo = bitcoinMemo(callData ?? '69420');
            const { fee, requiredFee } = await estimateBitcoinFees({
                userAddress: address,
                publicKey: connectedPublicKey(address),
                depositAddress: bitcoinAddress,
                version: version,
                memo: hexMemo,
                amount: bitcoinSatoshis(amount, depositAmount),
            })
            if (fee > 0n) {
                return { gas: fee, requiredFee, token: network.token }
            }

        } catch (e) {
            const error = e as Error;
            ErrorHandler({
                type: "GasProviderError",
                message: error.message,
                name: error.name,
                stack: error.stack,
                cause: error.cause
            });
        }
    }
}
