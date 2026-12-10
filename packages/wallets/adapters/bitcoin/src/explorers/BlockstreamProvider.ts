import type { BitcoinNetwork } from './BitcoinDataProvider.js'
import { EsploraProvider } from './EsploraProvider.js'

export class BlockstreamProvider extends EsploraProvider {
    protected readonly origin = 'https://blockstream.info'

    async fetchFeeRate(network: BitcoinNetwork, signal: AbortSignal): Promise<number> {
        const estimates = await this.get<Record<string, number>>(network, 'fee-estimates', signal)
        // Esplora can omit individual targets. Prefer next block, then the closest ones after it.
        for (const target of [1, 2, 3]) {
            const rate = estimates[target]
            if (Number.isFinite(rate) && rate > 0) {
                return Math.max(1, rate)
            }
        }
        throw new Error('Invalid Bitcoin fee rate')
    }
}
