import axios from 'axios'
import { BitcoinDataProvider, type BitcoinNetwork, type Utxo } from './BitcoinDataProvider.js'

export abstract class EsploraProvider extends BitcoinDataProvider {
    protected abstract readonly origin: string

    protected async get<T>(
        network: BitcoinNetwork,
        path: string,
        timeoutMs: number,
        responseType: 'json' | 'text' = 'json',
    ): Promise<T> {
        const basePath = network === 'testnet' ? '/testnet/api' : '/api'
        const { data } = await axios.get<T>(`${this.origin}${basePath}/${path}`, { timeout: timeoutMs, responseType })
        return data
    }

    async fetchUtxos(address: string, network: BitcoinNetwork, timeoutMs: number): Promise<Utxo[]> {
        const utxos = await this.get<Utxo[]>(network, `address/${encodeURIComponent(address)}/utxo`, timeoutMs)
        if (!Array.isArray(utxos)) {
            throw new Error('Invalid Bitcoin UTXO response')
        }
        return utxos
    }

    fetchTransactionHex(txid: string, network: BitcoinNetwork, timeoutMs: number): Promise<string> {
        return this.get<string>(network, `tx/${encodeURIComponent(txid)}/hex`, timeoutMs, 'text')
    }
}

export function positiveFeeRate(rate: number): number {
    if (!Number.isFinite(rate) || rate <= 0) {
        throw new Error('Invalid Bitcoin fee rate')
    }
    return rate
}
