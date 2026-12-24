import type { BitcoinNetwork } from '../../explorers/BitcoinDataProvider.js'

export type TransactionBuilderParams = {
    amount: number,
    depositAddress: string,
    userAddress: string,
    publicKey?: string,
    memo: string,
    feeRate?: number
    version: BitcoinNetwork
}
