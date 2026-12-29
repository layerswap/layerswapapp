import { Transaction, Connection } from '@solana/web3.js';
import { SignerWalletAdapterProps } from '@solana/wallet-adapter-base';
import { transactionSenderAndConfirmationWaiter } from './transactionBuilder';
import { simulateBeforeSigning } from './simulateBeforeSigning';

export const configureAndSendCurrentTransaction = async (
    transaction: Transaction,
    connection: Connection,
    signTransaction: SignerWalletAdapterProps['signTransaction'],
) => {

    await simulateBeforeSigning(transaction, connection);

    // a blockhash lasts about 30 seconds, so fetch it right before the wallet prompt
    const blockHash = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockHash.blockhash;
    transaction.lastValidBlockHeight = blockHash.lastValidBlockHeight;

    const signed = await signTransaction(transaction);

    return transactionSenderAndConfirmationWaiter({
        connection,
        serializedTransaction: signed.serialize(),
        blockhashWithExpiryBlockHeight: blockHash,
    });
};
