import assert from 'node:assert/strict'
import test, { mock } from 'node:test'
import { PublicKey, TransactionExpiredBlockheightExceededError } from '@solana/web3.js'

// Avoid loading unrelated chain utilities from the package barrel.
mock.module('@layerswap/utils', { namedExports: { sleep: () => new Promise(resolve => setTimeout(resolve, 5)) } })
const { transactionSenderAndConfirmationWaiter } = await import('../src/transferProvider/transactionBuilder.ts')

const signature = '1'.repeat(64)
const blockhashWithExpiryBlockHeight = {
    blockhash: PublicKey.default.toBase58(),
    lastValidBlockHeight: 100,
}
const instructionError = { InstructionError: [0, { Custom: 1 }] }
const status = (err = null) => ({
    context: { slot: 42 },
    value: { slot: 42, confirmations: 1, err, confirmationStatus: 'confirmed' },
})
const pending = () => new Promise(() => { })

function createConnection({ confirm, signatureStatus = pending, blockHeight = async () => 100 }) {
    const statusRequests = []
    const sent = []
    const connection = {
        getBlockHeight: blockHeight,
        sendRawTransaction: async transaction => {
            sent.push(transaction)
            return signature
        },
        confirmTransaction: confirm,
        getSignatureStatus: async (_signature, config) => {
            statusRequests.push(config)
            return signatureStatus(config)
        },
    }
    return { connection, statusRequests, sent }
}

function send(connection) {
    return transactionSenderAndConfirmationWaiter({
        connection,
        serializedTransaction: Buffer.alloc(0),
        blockhashWithExpiryBlockHeight,
    })
}

test('returns the sent signature once confirmed', async () => {
    const { connection } = createConnection({ confirm: async () => ({ value: { err: null } }) })

    assert.equal(await send(connection), signature)
})

test('throws when the confirmed transaction failed on chain', async () => {
    const { connection } = createConnection({ confirm: async () => ({ value: { err: instructionError } }) })

    await assert.rejects(send(connection), /InstructionError/)
})

test('falls back to status polling when the confirmation subscription stalls', async () => {
    const { connection } = createConnection({ confirm: pending, signatureStatus: async () => status() })

    assert.equal(await send(connection), signature)
})

test('returns the signature when the confirmation expired but the transaction landed', async () => {
    const { connection, statusRequests } = createConnection({
        confirm: async () => { throw new TransactionExpiredBlockheightExceededError(signature) },
        signatureStatus: async config => config?.searchTransactionHistory ? status() : pending(),
    })

    assert.equal(await send(connection), signature)
    assert.deepEqual(statusRequests.at(-1), { searchTransactionHistory: true })
})

test('throws the expiry when the transaction never landed', async () => {
    const { connection } = createConnection({
        confirm: async () => { throw new TransactionExpiredBlockheightExceededError(signature) },
        signatureStatus: async () => ({ context: { slot: 42 }, value: null }),
    })

    await assert.rejects(send(connection), TransactionExpiredBlockheightExceededError)
})

test('an approval that outlived its blockhash expires without being sent', async () => {
    const { connection, sent } = createConnection({ confirm: pending, blockHeight: async () => 101 })

    await assert.rejects(send(connection), { name: 'TransactionExpired' })
    assert.equal(sent.length, 0)
})

test('an unavailable block height does not block the transfer', async () => {
    const { connection } = createConnection({
        confirm: async () => ({ value: { err: null } }),
        blockHeight: async () => { throw new Error('429 Too Many Requests') },
    })

    assert.equal(await send(connection), signature)
})
