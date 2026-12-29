import { TransactionExpiredBlockheightExceededError } from "@solana/web3.js";
import type {
    BlockhashWithExpiryBlockHeight,
    Connection,
    SignatureStatus,
    TransactionError,
} from "@solana/web3.js";
import { sleep } from "@layerswap/utils";
import { ActionMessageType } from "@layerswap/widget-types";
import { walletActionError } from "@layerswap/wallet-core/errors";

type TransactionSenderAndConfirmationWaiterArgs = {
    connection: Connection;
    serializedTransaction: Buffer;
    blockhashWithExpiryBlockHeight: BlockhashWithExpiryBlockHeight;
};

const SEND_OPTIONS = {
    skipPreflight: true,
};

const isConfirmed = (status: SignatureStatus | null): status is SignatureStatus =>
    status?.confirmationStatus === "confirmed" || status?.confirmationStatus === "finalized";

export async function transactionSenderAndConfirmationWaiter({
    connection,
    serializedTransaction,
    blockhashWithExpiryBlockHeight,
}: TransactionSenderAndConfirmationWaiterArgs): Promise<string> {
    // The widget re-prompts on TransactionExpired, so only use it while nothing has been sent.
    const blockHeight = await connection.getBlockHeight("confirmed").catch(() => undefined);
    if (blockHeight !== undefined && blockHeight > blockhashWithExpiryBlockHeight.lastValidBlockHeight) {
        throw walletActionError(ActionMessageType.TransactionExpired, { message: "Transaction expired before it was approved" });
    }

    const signature = await connection.sendRawTransaction(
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

    // in case ws socket died
    const pollStatus = async (): Promise<TransactionError | null> => {
        while (!abortSignal.aborted) {
            await sleep(2000);
            try {
                const { value } = await connection.getSignatureStatus(signature);
                if (isConfirmed(value)) return value.err;
            } catch (e) {
                console.warn(`Failed to read transaction status: ${e}`);
            }
        }
        return new Promise<never>(() => { });
    };

    let transactionError: TransactionError | null;
    try {
        abortableResender();
        transactionError = await Promise.race([
            connection.confirmTransaction(
                { ...blockhashWithExpiryBlockHeight, signature },
                "confirmed"
            ).then(({ value }) => value.err),
            pollStatus(),
        ]);
    } catch (e) {
        if (!(e instanceof TransactionExpiredBlockheightExceededError)) throw e;
        // the confirmation can miss a transaction that landed, so check history before failing
        const { value } = await connection.getSignatureStatus(signature, {
            searchTransactionHistory: true,
        });
        if (!isConfirmed(value)) throw e;
        transactionError = value.err;
    } finally {
        controller.abort();
    }

    if (transactionError) {
        throw new Error(`Transaction ${signature} failed: ${JSON.stringify(transactionError)}`);
    }

    return signature;
}
