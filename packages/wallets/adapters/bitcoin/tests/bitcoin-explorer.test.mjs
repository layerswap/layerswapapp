import assert from 'node:assert/strict'
import test from 'node:test'
import axios from 'axios'
import ecc from '@bitcoinerlab/secp256k1'
import { networks, payments, Transaction } from 'bitcoinjs-lib'
import { BitcoinExplorer, bitcoinExplorer } from '../dist/esm/bitcoinExplorer.js'
import { BlockstreamProvider } from '../dist/esm/explorers/BlockstreamProvider.js'
import { MempoolProvider } from '../dist/esm/explorers/MempoolProvider.js'
import { transactionBuilder } from '../dist/esm/transferProvider/transactionBuilder/index.js'

for (const version of ['mainnet', 'testnet']) {
    test(`a blocked mempool.space still produces a signable ${version} deposit`, async t => {
        const network = version === 'testnet' ? networks.testnet : networks.bitcoin
        const apiPath = version === 'testnet' ? '/testnet/api' : '/api'
        const key = Buffer.alloc(32, 9)
        const publicKey = ecc.pointFromScalar(key)
        const account = payments.p2wpkh({ pubkey: publicKey, network })
        const previous = new Transaction()
        previous.addInput(Buffer.alloc(32), 0xffffffff)
        previous.addOutput(account.output, 30_000n)
        const responses = new Map([
            [`${apiPath}/address/${account.address}/utxo`, [{ txid: previous.getId(), vout: 0, value: 30_000 }]],
            [`${apiPath}/tx/${previous.getId()}/hex`, previous.toHex()],
            [`${apiPath}/fee-estimates`, { 6: 2.5 }],
        ])
        t.mock.method(axios, 'get', async (url, { timeout }) => {
            const { hostname, pathname } = new URL(url)
            assert.ok(timeout > 0 && timeout <= 10_000)
            if (hostname === 'mempool.space') throw new axios.AxiosError('Network Error', 'ERR_NETWORK')
            assert.equal(hostname, 'blockstream.info')
            assert.ok(responses.has(pathname), pathname)
            return { data: responses.get(pathname) }
        })

        assert.equal(await bitcoinExplorer.fetchBalance(account.address, version), 30_000n)
        const { psbt, inputsToSign, fee } = await transactionBuilder({
            userAddress: account.address, depositAddress: account.address, amount: 5_000, memo: 'abc', version,
        })
        assert.deepEqual(inputsToSign, [{ address: account.address, sigHash: 1, signingIndexes: [0] }])
        psbt.signInput(0, { publicKey, sign: hash => ecc.sign(hash, key) })
        psbt.finalizeAllInputs()
        assert.equal(psbt.extractTransaction().outs[0].value, 5_000n)
        assert.equal(psbt.getFee(), fee)
        assert.ok(Number(fee) >= psbt.extractTransaction().virtualSize() * 2.5)
    })
}

test('a successful empty UTXO read is final, while two failed reads propagate an error', async t => {
    const calls = t.mock.method(axios, 'get', async () => ({ data: [] }))
    assert.deepEqual(await bitcoinExplorer.fetchUtxos('address', 'mainnet'), [])
    assert.equal(calls.mock.callCount(), 1)

    calls.mock.mockImplementation(async () => { throw new Error('Explorer unavailable') })
    await assert.rejects(bitcoinExplorer.fetchUtxos('address', 'mainnet'), /Explorer unavailable/)
    assert.equal(calls.mock.callCount(), 3)
})

test('a missing fallback fee estimate cannot produce a signable fee rate', async t => {
    t.mock.method(axios, 'get', async () => ({ data: {} }))
    await assert.rejects(bitcoinExplorer.fetchFeeRate('mainnet'), /Invalid Bitcoin fee rate/)
})

test('registration order determines which provider supplies the fee', async t => {
    const requests = []
    t.mock.method(axios, 'get', async url => {
        const { hostname } = new URL(url)
        requests.push(hostname)
        return { data: hostname === 'mempool.space' ? { economyFee: 2, minimumFee: 3 } : { 6: 0.5 } }
    })

    assert.equal(await bitcoinExplorer.fetchFeeRate('mainnet'), 3)
    const blockstreamFirst = new BitcoinExplorer([new BlockstreamProvider(), new MempoolProvider()])
    assert.equal(await blockstreamFirst.fetchFeeRate('mainnet'), 1)
    assert.deepEqual(requests, ['mempool.space', 'blockstream.info'])
})
