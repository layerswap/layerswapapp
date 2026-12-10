export type BitcoinNetwork = 'mainnet' | 'testnet'

export interface Utxo {
    txid: string
    vout: number
    value: number
    status: { confirmed: boolean; block_height?: number }
}

export abstract class BitcoinDataProvider {
    /** Balance of the address in satoshis. */
    async fetchBalance(address: string, network: BitcoinNetwork, timeoutMs: number): Promise<bigint> {
        const utxos = await this.fetchUtxos(address, network, timeoutMs)
        return utxos.reduce((sum, utxo) => sum + BigInt(utxo.value), 0n)
    }

    /** Fee rate in satoshis per virtual byte. */
    abstract fetchFeeRate(network: BitcoinNetwork, timeoutMs: number): Promise<number>
    abstract fetchUtxos(address: string, network: BitcoinNetwork, timeoutMs: number): Promise<Utxo[]>
    abstract fetchTransactionHex(txid: string, network: BitcoinNetwork, timeoutMs: number): Promise<string>
}
