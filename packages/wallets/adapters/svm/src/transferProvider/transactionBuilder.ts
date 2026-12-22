import { TransactionExpiredBlockheightExceededError } from "@solana/web3.js";
import type {
    BlockhashWithExpiryBlockHeight,
    Connection,
    VersionedTransactionResponse,
} from "@solana/web3.js";
import { retry, sleep } from "@layerswap/utils";

type TransactionSenderAndConfirmationWaiterArgs = {
    connection: Connection;
    serializedTransaction: Buffer;
    blockhashWithExpiryBlockHeight: BlockhashWithExpiryBlockHeight;
};

const SEND_OPTIONS = {
    skipPreflight: true,
};

export async function transactionSenderAndConfirmationWaiter({
    connection,
    serializedTransaction,
    blockhashWithExpiryBlockHeight,
}: TransactionSenderAndConfirmationWaiterArgs): Promise<VersionedTransactionResponse | null> {
    const txid = await connection.sendRawTransaction(
        serializedTransaction,
        SEND_OPTIONS
    );

    const controller = new AbortController();
    const abortSignal = controller.signal;

    const abortableResender = async () => {
        while (true) {
            await sleep(2000);
            if (abortSignal.aborted) return;
            try {
                await connection.sendRawTransaction(
                    serializedTransaction,
                    SEND_OPTIONS
                );
            } catch (e) {
                console.warn(`Failed to resend transaction: ${e}`);
            }
        }
    };

    try {
        abortableResender();
        const lastValidBlockHeight =
            blockhashWithExpiryBlockHeight.lastValidBlockHeight;

        // this would throw TransactionExpiredBlockheightExceededError
        await Promise.race([
            connection.confirmTransaction(
                {
                    ...blockhashWithExpiryBlockHeight,
                    lastValidBlockHeight,
                    signature: txid,
                },
                "confirmed"
            ),
            new Promise(async (resolve) => {
                // in case ws socket died
                while (!abortSignal.aborted) {
                    await sleep(2000);
                    try {
                        const tx = await connection.getSignatureStatus(txid, {
                            searchTransactionHistory: false,
                        });
                        if (isConfirmed(tx?.value?.confirmationStatus)) {
                            resolve(tx);
                        }
                    } catch (e) {
                        console.warn(`Failed to read transaction status: ${e}`);
                    }
                }
            }),
        ]);
    } catch (e) {
        if (e instanceof TransactionExpiredBlockheightExceededError) {
            // The blockhash can expire after the transaction landed unnoticed.
            const status = await connection.getSignatureStatus(txid, {
                searchTransactionHistory: true,
            });
            if (!isConfirmed(status?.value?.confirmationStatus)) {
                return null;
            }
        } else {
            // invalid state from web3.js
            throw e;
        }
    } finally {
        controller.abort();
    }

    // in case rpc is not synced yet, we add some retries
    const response = retry(
        async () => {
            const response = await connection.getTransaction(txid, {
                commitment: "confirmed",
                maxSupportedTransactionVersion: 1,
            });
            if (!response) {
                throw new Error("Transaction not found");
            }
            return response;
        }
    );

    return response;
}

const isConfirmed = (status: string | null | undefined) =>
    status === "confirmed" || status === "finalized";
