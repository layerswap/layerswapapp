import { isTestnetApi, parseUnits } from "@layerswap/utils";
import { GasProvider, GasProps, GasWithToken, NetworkType, LayerswapNetwork } from "@layerswap/widget-types";

export class TronGasProvider implements GasProvider {
    supportsNetwork(network: LayerswapNetwork): boolean {
        return (network.type === NetworkType.Tron && !isTestnetApi())
    }

    async getGas({ address, network, token }: GasProps): Promise<GasWithToken | undefined> {

        const { TronWeb } = await import('tronweb');
        const tronWeb = new TronWeb({ fullNode: network.node_url, solidityNode: network.node_url });

        if (!token.contract) throw new Error('Not implemented for native asset');
        if (!network.token) throw new Error('Network token not found');
        try {
            const params = await tronWeb.trx.getChainParameters();
            const energyPriceParam = params.find(p => p.key === "getEnergyFee");
            const energyPrice = energyPriceParam?.value

            if (!energyPrice) throw new Error('Failed to estimate energy price');

            const transaction = await tronWeb.transactionBuilder.triggerConstantContract(
                token.contract,
                'transfer(address,uint256)',
                {},
                [
                    { type: 'address', value: 'TWRdG7FoGpksQjpKjqvw2TENPDGaoxUJ8a' },
                    { type: 'uint256', value: parseUnits('0.5', token.decimals).toString() },
                ],
                address,
            );
            const energyUsage = transaction.energy_used;

            if (!energyUsage) throw new Error('Failed to estimate energy usage');

            const gas = BigInt(energyUsage) * BigInt(energyPrice);
            if (gas > 0n) return { gas, token: network.token }
        } catch (e) {
            throw new Error(e.message)
        }

    }
}
