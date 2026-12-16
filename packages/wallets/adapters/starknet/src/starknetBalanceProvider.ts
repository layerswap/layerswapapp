import { NetworkType } from '@layerswap/widget-types';
import Erc20Abi from './jsons/ERC20.json'
import { insertIfNotExists } from "@layerswap/widget-types";
import { BalanceProvider, TokenBalance } from "@layerswap/widget-types";

export class StarknetBalanceProvider extends BalanceProvider {
    supportsNetwork: BalanceProvider['supportsNetwork'] = (network) => {
        return network.type === NetworkType.Starknet
    }

    fetchBalance: BalanceProvider['fetchBalance'] = async (address, network) => {
        const {
            Contract,
            RpcProvider,
            uint256,
        } = await import("starknet-rpc");

        let balances: TokenBalance[] = []

        if (!network?.tokens) return

        const provider = await RpcProvider.create({
            nodeUrl: network.node_url,
        });

        const tokens = insertIfNotExists(network.tokens || [], network.token)

        for (const token of tokens) {
            try {

                const erc20 = new Contract({ abi: Erc20Abi, address: token.contract!, providerOrAccount: provider });
                const balanceResult = await erc20.balanceOf(address);

                const balance = {
                    network: network.name,
                    token: token.symbol,
                    amount: uint256.uint256ToBN(balanceResult.balance),
                    request_time: new Date().toJSON(),
                    decimals: token.decimals,
                    isNativeCurrency: token.symbol === network.token?.symbol,
                }
                balances.push(balance)

            }
            catch (e) {
                balances.push(this.resolveTokenBalanceFetchError(e, token, network))
            }
        }
        return balances
    }
}
