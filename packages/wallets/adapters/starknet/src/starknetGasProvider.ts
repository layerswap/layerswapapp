import { isTestnetApi, baseUnitsToNumber } from "@layerswap/utils";
import { CallData, cairo, type Call } from "starknet";
import type { EstimateFeeResponseOverhead } from "starknet-rpc";
import { GasProvider, GasProps } from "@layerswap/widget-types";
import { utils } from "ethers";
import { isStarknetNetwork, READY_X_CONNECTOR_ID } from "./constants";

export class StarknetGasProvider implements GasProvider {
    supportsNetwork = isStarknetNetwork

    getGas = async ({ network, token, wallet, address = wallet?.address, amount, amountInBaseUnits }: GasProps) => {

        const testnetWatchdog = '0x0423074c4bf903478daaa719bb3b1539d23af07db07101d263c78d75e5e6e0a3'
        const mainnetWatchdog = '0x022993789c33e54e0d296fc266a9c9a2e9dcabe2e48941f5fa1bd5692ac4a8c4'
        const mainnetRecipient = '0x19252B1dEef483477C4D30cFcc3e5Ed9C82FAFEA44669c182A45A01b4FdB97a'
        const testnetRecipient = '0x065a93bf9a33c87346f534a3b6c825e5c9e86a8e612cba683d0271aae5062d21'
        const version = isTestnetApi() ? 'testnet' : 'prod'
        const recipient = version === 'prod' ? mainnetRecipient : testnetRecipient
        const watchdogContract = version === 'prod' ? mainnetWatchdog : testnetWatchdog
        const starknetWalletAccount = wallet?.metadata?.starknetAccount

        if (!token || !network.token || !token.contract || !starknetWalletAccount) return

        const checkSender = () => {
            if (!address) return
            if (!starknetWalletAccount.address || BigInt(address) !== BigInt(starknetWalletAccount.address)) {
                throw Object.assign(new Error('The selected Starknet wallet account changed.'), {
                    code: 'STARKNET_SENDER_MISMATCH',
                })
            }
        }
        checkSender()

        let transferAmount = 100000n
        if (amountInBaseUnits != null) {
            transferAmount = BigInt(amountInBaseUnits)
        } else if (amount != null) {
            const text = amount.toString()
            try {
                transferAmount = utils.parseUnits(/e/i.test(text) ? amount.toFixed(token.decimals) : text, token.decimals).toBigInt()
            } catch {
                // A token switch can leave an amount with more decimals than this token supports.
                return
            }
        }

        const transferCall: Call = {
            contractAddress: token.contract.toLowerCase(),
            entrypoint: "transfer",
            calldata: CallData.compile({
                recipient,
                amount: cairo.uint256(transferAmount),
            })
        };

        const watch: Call = {
            contractAddress: watchdogContract,
            entrypoint: "watch",
            calldata: ["69420"],
        };
        let resp: EstimateFeeResponseOverhead
        try {
            resp = await starknetWalletAccount.estimateInvokeFee([transferCall, watch], { skipValidate: true })
        } finally {
            // The SDK can change its sender while the RPC request is in flight.
            checkSender()
        }
        if (!resp?.overall_fee) throw new Error('Missing Starknet fee estimate')
        const gas = baseUnitsToNumber(BigInt(resp.overall_fee), network.token.decimals)

        if (wallet?.metadata?.connectorId === READY_X_CONNECTOR_ID) {
            // Ready X's native STRK review doubles both resource usage and unit price.
            // Max must reserve their product while the fee display shows the estimate.
            return { gas, maxFee: gas * 4, token: network.token }
        }
        return { gas, token: network.token }

    }
}
