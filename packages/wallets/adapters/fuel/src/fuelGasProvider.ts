import WatchdogAbi from './jsons/FUELWATCHDOG.json'
import { GasProvider, GasProps, GasWithToken, LayerswapNetwork, NetworkType } from "@layerswap/widget-types";
import { parseUnits } from "@layerswap/utils";
import { ErrorHandler } from "@layerswap/widget-types";

export class FuelGasProvider implements GasProvider {
    supportsNetwork(network: LayerswapNetwork): boolean {
        return network.type === NetworkType.Fuel
    }

    async getGas({ address, network, token }: GasProps): Promise<GasWithToken | undefined> {

        if (!network.metadata?.watchdog_contract) throw new Error("Watchdog contract not found")
        if (!network?.token) throw new Error("No native token provided")

        try {
            const { Provider, Contract, Address } = await import('fuels')

            const provider = new Provider(network?.node_url);

            const contract = new Contract(network.metadata?.watchdog_contract, WatchdogAbi, provider);

            const asset_id = await provider.getBaseAssetId();
            const assetAddress = Address.fromB256(token.contract || asset_id);
            const assetId = assetAddress.toAssetId();

            const parsedAmount = parseUnits('0.005', token.decimals).toString()
            const receiver = { bits: Address.fromDynamicInput('0x0B1956a6737cb62fF5E66479F7770315fb5055BB75888b6C2Be43155F6dF1704').toB256() };

            const scope = contract.functions
                .watch(42069, receiver)
                .txParams({
                    variableOutputs: 1,
                })
                .callParams({
                    forward: [parsedAmount, assetId.bits],
                })

            const { maxFee } = await scope.getTransactionCost();

            const gas = BigInt(maxFee.toString()) * 2n

            if (gas > 0n) return { gas, token: network.token }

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
