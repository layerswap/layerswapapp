import type { Transaction, Connection } from '@solana/web3.js';
import base58 from 'bs58';
import type { SignerWalletAdapterProps } from '@solana/wallet-adapter-base';
import { transactionSenderAndConfirmationWaiter } from './transactionBuilder';

export const configureAndSendCurrentTransaction = async (
    transaction: Transaction,
    connection: Connection,
    signTransaction: SignerWalletAdapterProps['signTransaction'],
) => {

    const blockHash = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockHash.blockhash;
    transaction.lastValidBlockHeight = blockHash.lastValidBlockHeight;

    const signed = await signTransaction(transaction);

    const res = await transactionSenderAndConfirmationWaiter({
        connection,
        serializedTransaction: signed.serialize(),
        blockhashWithExpiryBlockHeight: blockHash,
    });

    if (!res) {
        throw new Error('The transaction expired before it was confirmed')
    }
    if (res.meta?.err) {
        throw new Error(res.meta.err.toString())
    }

    return signed.signature ? base58.encode(signed.signature) : res.transaction.signatures[0];
};
