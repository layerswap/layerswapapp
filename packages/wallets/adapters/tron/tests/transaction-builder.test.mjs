import assert from 'node:assert/strict'
import test from 'node:test'
import { buildInitialTransaction } from '../dist/esm/transferProvider/transactionBuilder.js'

const limit = BigInt(Number.MAX_SAFE_INTEGER)
const tronWeb = { transactionBuilder: {
    sendTrx: (_, amount) => amount,
    triggerSmartContract: (_, __, options, params) => ({ transaction: { fee: options.feeLimit, amount: params[1].value } }),
} }

test('native TRX rejects amounts outside the SDK integer range', async () => {
    const props = { tronWeb, token: {}, amount: limit }
    assert.equal(await buildInitialTransaction(props), Number.MAX_SAFE_INTEGER)
    await assert.rejects(buildInitialTransaction({ ...props, amount: limit + 2n }), RangeError)
})

test('TRC-20 amounts remain strings and the numeric fee limit must be safe', async () => {
    const props = { tronWeb, token: { contract: 'token' }, amount: limit + 2n, gas: limit }
    assert.deepEqual(await buildInitialTransaction(props), { fee: Number.MAX_SAFE_INTEGER, amount: '9007199254740993' })
    assert.equal((await buildInitialTransaction({ ...props, gas: undefined })).fee, 100000000)
    await assert.rejects(buildInitialTransaction({ ...props, gas: limit + 1n }), RangeError)
})
