import axios from 'axios'
import { Transaction } from 'bitcoinjs-lib'
import { BitcoinDataProvider, type BitcoinNetwork, type Utxo } from './BitcoinDataProvider.js'

export abstract class EsploraProvider extends BitcoinDataProvider {
    protected abstract readonly origin: string

    protected async get<T>(
        network: BitcoinNetwork,
        path: string,
        signal: AbortSignal,
        responseType: 'json' | 'text' = 'json',
    ): Promise<T> {
        const basePath = network === 'testnet' ? '/testnet/api' : '/api'
        const { data } = await axios.get<T>(`${this.origin}${basePath}/${path}`, { signal, responseType })
        return data
    }

    async fetchUtxos(address: string, network: BitcoinNetwork, signal: AbortSignal): Promise<Utxo[]> {
        const utxos = await this.get<Utxo[]>(network, `address/${encodeURIComponent(address)}/utxo`, signal)
        if (!Array.isArray(utxos)) {
            throw new Error('Invalid Bitcoin UTXO response')
        }
        // Spending pending outputs can exceed the node's mempool cluster limit.
        // Use the same confirmed outputs for balances, fee estimates and signing.
        return utxos.filter(utxo => utxo.status?.confirmed === true)
    }

    async fetchTransaction(txid: string, network: BitcoinNetwork, signal: AbortSignal): Promise<Transaction> {
        const body = await this.get<string>(network, `tx/${encodeURIComponent(txid)}/hex`, signal, 'text')
        const hex = body.trim()
        // bitcoinjs stops decoding at the first invalid byte, so validate the whole response.
        if (hex.length % 2 !== 0 || /[^0-9a-f]/i.test(hex)) {
            throw new Error('Invalid Bitcoin transaction hex')
        }
        const transaction = Transaction.fromHex(hex)
        if (transaction.getId() !== txid) {
            throw new Error('Bitcoin previous transaction does not match its id')
        }
        return transaction
    }
}
