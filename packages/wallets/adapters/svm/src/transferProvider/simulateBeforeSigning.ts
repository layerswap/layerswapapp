import { VersionedTransaction } from '@solana/web3.js';
import type { Connection, SimulatedTransactionResponse, Transaction } from '@solana/web3.js';
import { ActionMessageType } from '@layerswap/widget-types';
import { walletActionError } from '@layerswap/wallet-core/errors';

const INSUFFICIENT_FUNDS = /insufficient (funds|lamports)|InsufficientFunds|InvalidAccountForFee|AccountNotFound/i;

export async function simulateBeforeSigning(transaction: Transaction, connection: Connection) {
    let result: SimulatedTransactionResponse;
    try {
        ({ value: result } = await connection.simulateTransaction(
            new VersionedTransaction(transaction.compileMessage()),
            { sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed' },
        ));
    } catch (e) {
        // an unavailable simulation shouldn't block the transfer
        console.warn(`Failed to simulate transaction: ${e}`);
        return;
    }
    if (!result.err) return;

    const failure = JSON.stringify(result.err);
    const logs = result.logs ?? [];
    if (INSUFFICIENT_FUNDS.test(failure) || logs.some(log => INSUFFICIENT_FUNDS.test(log))) {
        throw walletActionError(ActionMessageType.InsufficientFunds, { message: 'Insufficient balance for this transfer' });
    }
    const reason = logs.filter(log => /error/i.test(log)).at(-1);
    throw new Error(`Transaction simulation failed: ${reason ?? failure}`);
}
