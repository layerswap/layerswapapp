import type { BitcoinNetwork } from './BitcoinDataProvider.js'
import { EsploraProvider, positiveFeeRate } from './EsploraProvider.js'

export class BlockstreamProvider extends EsploraProvider {
    protected readonly origin = 'https://blockstream.info'

    async fetchFeeRate(network: BitcoinNetwork, timeoutMs: number): Promise<number> {
        const estimates = await this.get<Record<string, number>>(network, 'fee-estimates', timeoutMs)
        // Use the six-block estimate with a 1 sat/vB floor for legacy relay policies.
        return Math.max(1, positiveFeeRate(estimates['6']))
    }
}
