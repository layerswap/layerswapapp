import type { BitcoinNetwork } from './BitcoinDataProvider.js'
import { EsploraProvider, positiveFeeRate } from './EsploraProvider.js'

export class MempoolProvider extends EsploraProvider {
    protected readonly origin = 'https://mempool.space'

    async fetchFeeRate(network: BitcoinNetwork, timeoutMs: number): Promise<number> {
        const { economyFee, minimumFee } = await this.get<{ economyFee: number; minimumFee: number }>(
            network, 'v1/fees/recommended', timeoutMs,
        )
        return positiveFeeRate(Math.max(economyFee, minimumFee))
    }
}
