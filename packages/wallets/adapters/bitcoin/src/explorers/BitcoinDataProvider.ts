import type { Transaction } from 'bitcoinjs-lib'

export type BitcoinNetwork = 'mainnet' | 'testnet'

export interface Utxo {
    txid: string
    vout: number
    value: number
    status: { confirmed: boolean; block_height?: number }
}

export abstract class BitcoinDataProvider {
    /** Balance of the address in satoshis. */
    async fetchBalance(address: string, network: BitcoinNetwork, signal: AbortSignal): Promise<bigint> {
        const utxos = await this.fetchUtxos(address, network, signal)
        return utxos.reduce((sum, utxo) => sum + BigInt(utxo.value), 0n)
    }

    /** Fee rate in satoshis per virtual byte. */
    abstract fetchFeeRate(network: BitcoinNetwork, signal: AbortSignal): Promise<number>
    abstract fetchUtxos(address: string, network: BitcoinNetwork, signal: AbortSignal): Promise<Utxo[]>
    /** Return the parsed previous transaction after checking its ID. */
    abstract fetchTransaction(txid: string, network: BitcoinNetwork, signal: AbortSignal): Promise<Transaction>
}
