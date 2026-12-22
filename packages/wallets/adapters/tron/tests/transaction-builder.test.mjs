import assert from 'node:assert/strict'
import test from 'node:test'
import { buildInitialTransaction } from '../dist/esm/transferProvider/transactionBuilder.js'

const tronWeb = { transactionBuilder: {
    sendTrx: (_, amount) => amount,
    triggerSmartContract: (_, __, options, params) => ({ transaction: { fee: options.feeLimit, amount: params[1].value } }),
} }

test('TRC-20 amounts keep exact base units and the fee limit is in sun', async () => {
    const props = { tronWeb, token: { contract: 'token' }, amount: 9007199254740993n, gas: 1500000n }
    assert.deepEqual(await buildInitialTransaction(props), { fee: 1500000, amount: '9007199254740993' })
    assert.equal((await buildInitialTransaction({ ...props, gas: undefined })).fee, 100000000)
})
