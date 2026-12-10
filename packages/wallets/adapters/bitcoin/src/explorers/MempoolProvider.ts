import type { BitcoinNetwork } from './BitcoinDataProvider.js'
import { EsploraProvider } from './EsploraProvider.js'

export class MempoolProvider extends EsploraProvider {
    protected readonly origin = 'https://mempool.space'

    async fetchFeeRate(network: BitcoinNetwork, signal: AbortSignal): Promise<number> {
        const { fastestFee, minimumFee } = await this.get<{ fastestFee: number; minimumFee: number }>(
            network, 'v1/fees/recommended', signal,
        )
        const rate = Math.max(fastestFee, minimumFee)
        if (!Number.isFinite(rate) || rate <= 0) {
            throw new Error('Invalid Bitcoin fee rate')
        }
        return rate
    }
}
