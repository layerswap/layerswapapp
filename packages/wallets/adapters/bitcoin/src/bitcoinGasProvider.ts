import { bitcoinMemo } from "./transferProvider/bitcoinMemo.js";
import { connectedPublicKey } from "./service/connectedPublicKey.js";
import { estimateBitcoinFees } from "./transferProvider/transactionBuilder/buildPsbt.js";
import { AppSettings } from "@layerswap/utils";
import { baseUnitsToNumber, parseUnits } from "@layerswap/utils/common";
import { ErrorHandler, NetworkType, type LayerswapNetwork, type GasProps, type GasWithToken, type GasProvider } from "@layerswap/widget-types";

export class BitcoinGasProvider implements GasProvider {
    supportsNetwork(network: LayerswapNetwork): boolean {
        return network.type === NetworkType.Bitcoin
    }

    async getGas({ address, network, recipientAddress, amount, amountInBaseUnits, callData }: GasProps): Promise<GasWithToken | undefined> {
        if (!network?.token) throw new Error("No native token provided")
        if (!address) throw new Error("No address provided")

        const version = AppSettings.isTestnet() ? 'testnet' : 'mainnet';
        const bitcoinAddress = recipientAddress || (version === 'testnet'
            ? 'tb1q5dc7f552h57tfepls66tgkta8wwjpha3ktw45s'
            : 'bc1plxa9q77gz9r33g8pd4c2ygzezchjffuedtzdrkclyceseyw8v80qasmquf');

        try {
            const amountInSatoshi = Number(amountInBaseUnits && amountInBaseUnits !== '0' ? parseUnits(amountInBaseUnits, 0) : parseUnits(amount ?? 0, 8));
            const hexMemo = bitcoinMemo(callData ?? '69420');
            const { fee, requiredFee } = await estimateBitcoinFees({
                userAddress: address,
                publicKey: connectedPublicKey(address),
                depositAddress: bitcoinAddress,
                version: version,
                memo: hexMemo,
                amount: amountInSatoshi,
            })
            const formattedGas = baseUnitsToNumber(fee, network.token.decimals)
            if (formattedGas) {
                return { gas: formattedGas, requiredFee: baseUnitsToNumber(requiredFee, network.token.decimals), token: network.token }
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
