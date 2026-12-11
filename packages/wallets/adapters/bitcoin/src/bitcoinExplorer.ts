import axios from 'axios'
import type { Transaction } from 'bitcoinjs-lib'
import type { BitcoinDataProvider, BitcoinNetwork, Utxo } from './explorers/BitcoinDataProvider.js'
import { BlockstreamProvider } from './explorers/BlockstreamProvider.js'
import { MempoolProvider } from './explorers/MempoolProvider.js'

const DEFAULT_READ_TIMEOUT_MS = 10_000
const FALLBACK_DELAY_MS = 3_000

export class BitcoinExplorer {
    constructor(private readonly providers: readonly BitcoinDataProvider[]) {}

    fetchBalance(address: string, network: BitcoinNetwork, timeoutMs?: number): Promise<bigint> {
        return this.read((provider, signal) => provider.fetchBalance(address, network, signal), timeoutMs)
    }

    fetchFeeRate(network: BitcoinNetwork, timeoutMs?: number): Promise<number> {
        return this.read((provider, signal) => provider.fetchFeeRate(network, signal), timeoutMs)
    }

    fetchUtxos(address: string, network: BitcoinNetwork, timeoutMs?: number): Promise<Utxo[]> {
        return this.read((provider, signal) => provider.fetchUtxos(address, network, signal), timeoutMs)
    }

    fetchTransaction(txid: string, network: BitcoinNetwork, timeoutMs?: number): Promise<Transaction> {
        return this.read((provider, signal) => provider.fetchTransaction(txid, network, signal), timeoutMs)
    }

    private async read<T>(
        operation: (provider: BitcoinDataProvider, signal: AbortSignal) => Promise<T>,
        timeoutMs = DEFAULT_READ_TIMEOUT_MS,
    ): Promise<T> {
        const providers = this.providers
        if (!providers.length) throw new Error('No Bitcoin data providers registered')

        const budget = timeoutMs > 0 ? timeoutMs : DEFAULT_READ_TIMEOUT_MS
        const fallbackDelay = Math.min(FALLBACK_DELAY_MS, Math.ceil(budget / providers.length))
        return new Promise<T>((resolve, reject) => {
            const controller = new AbortController()
            let next = 0
            let pending = 0
            let fallbackTimer: ReturnType<typeof setTimeout>
            const deadlineTimer = setTimeout(() => {
                stop()
                reject(new axios.AxiosError('Bitcoin explorer read timed out', 'ECONNABORTED'))
            }, budget)

            function stop() {
                clearTimeout(deadlineTimer)
                clearTimeout(fallbackTimer)
                controller.abort()
            }

            async function startNext() {
                clearTimeout(fallbackTimer)
                const provider = providers[next++]
                pending++
                // A slow provider can still win after the next one starts.
                if (next < providers.length) {
                    fallbackTimer = setTimeout(startNext, fallbackDelay)
                }
                try {
                    const result = await operation(provider, controller.signal)
                    if (controller.signal.aborted) return
                    stop()
                    resolve(result)
                } catch (error) {
                    pending--
                    if (controller.signal.aborted) return
                    if (axios.isCancel(error) || (next === providers.length && pending === 0)) {
                        stop()
                        reject(error)
                    } else if (next < providers.length) {
                        void startNext()
                    }
                }
            }
            void startNext()
        })
    }
}

export const bitcoinExplorer = new BitcoinExplorer([
    new MempoolProvider(),
    new BlockstreamProvider(),
])
