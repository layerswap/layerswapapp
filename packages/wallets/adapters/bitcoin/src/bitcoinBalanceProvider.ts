import { TokenBalance, BalanceProvider, NetworkType } from "@layerswap/widget-types";
import { retry, isTestnetApi, baseUnitsToNumber } from "@layerswap/utils";
import { bitcoinExplorer } from './bitcoinExplorer.js'

export class BitcoinBalanceProvider extends BalanceProvider {
    supportsNetwork: BalanceProvider['supportsNetwork'] = (network) => {
        return network.type === NetworkType.Bitcoin
    }

    fetchBalance: BalanceProvider['fetchBalance'] = async (address, network, options) => {
        const token = network.tokens.find(t => t.symbol == 'BTC')

        if (!token) return

        try {
            const version = isTestnetApi() ? 'testnet' : 'mainnet'
            const balanceSats = await retry(
                () => bitcoinExplorer.fetchBalance(address, version, options?.timeoutMs),
                options?.retryCount ?? 3,
                500
            )

            const balanceObj: TokenBalance = {
                network: network.name,
                amount: baseUnitsToNumber(balanceSats, token.decimals),
                decimals: token.decimals,
                isNativeCurrency: network.token?.symbol === token.symbol,
                token: token.symbol,
                request_time: new Date().toJSON()
            }
            return [balanceObj]
        }
        catch (e) {
            return [this.resolveTokenBalanceFetchError(e, token, network, true)]
        }
    }
}
