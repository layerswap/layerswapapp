import axios from 'axios'
import type { BitcoinDataProvider, BitcoinNetwork, Utxo } from './explorers/BitcoinDataProvider.js'
import { BlockstreamProvider } from './explorers/BlockstreamProvider.js'
import { MempoolProvider } from './explorers/MempoolProvider.js'

const DEFAULT_READ_TIMEOUT_MS = 10_000

export class BitcoinExplorer implements BitcoinDataProvider {
    constructor(private readonly providers: readonly BitcoinDataProvider[]) {}

    fetchBalance(address: string, network: BitcoinNetwork, timeoutMs?: number): Promise<bigint> {
        return this.read((provider, timeout) => provider.fetchBalance(address, network, timeout), timeoutMs)
    }

    fetchFeeRate(network: BitcoinNetwork, timeoutMs?: number): Promise<number> {
        return this.read((provider, timeout) => provider.fetchFeeRate(network, timeout), timeoutMs)
    }

    fetchUtxos(address: string, network: BitcoinNetwork, timeoutMs?: number): Promise<Utxo[]> {
        return this.read((provider, timeout) => provider.fetchUtxos(address, network, timeout), timeoutMs)
    }

    fetchTransactionHex(txid: string, network: BitcoinNetwork, timeoutMs?: number): Promise<string> {
        return this.read((provider, timeout) => provider.fetchTransactionHex(txid, network, timeout), timeoutMs)
    }

    private async read<T>(
        operation: (provider: BitcoinDataProvider, timeout: number) => Promise<T>,
        timeoutMs = DEFAULT_READ_TIMEOUT_MS,
    ): Promise<T> {
        let remaining = timeoutMs > 0 ? timeoutMs : DEFAULT_READ_TIMEOUT_MS
        const deadline = Date.now() + remaining

        for (const [index, provider] of this.providers.entries()) {
            const providersLeft = this.providers.length - index
            // Reserve time for fallback providers if a browser stalls on one host.
            const timeout = providersLeft === 1
                ? remaining
                : Math.min(3_000, Math.ceil(remaining / providersLeft))
            try {
                return await operation(provider, timeout)
            } catch (error) {
                remaining = deadline - Date.now()
                if (providersLeft === 1 || remaining <= 0 || axios.isCancel(error)) {
                    throw error
                }
            }
        }
        throw new Error('No Bitcoin data providers registered')
    }
}

export const bitcoinExplorer = new BitcoinExplorer([
    new MempoolProvider(),
    new BlockstreamProvider(),
])
