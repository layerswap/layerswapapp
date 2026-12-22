import assert from 'node:assert/strict'
import test from 'node:test'
import { setImmediate as flushPromises } from 'node:timers/promises'
import axios from 'axios'
import ecc from '@bitcoinerlab/secp256k1'
import { networks, payments, Transaction } from 'bitcoinjs-lib'
import { BitcoinExplorer, bitcoinExplorer } from '../dist/esm/bitcoinExplorer.js'
import { BlockstreamProvider } from '../dist/esm/explorers/BlockstreamProvider.js'
import { MempoolProvider } from '../dist/esm/explorers/MempoolProvider.js'
import { transactionBuilder } from '../dist/esm/transferProvider/transactionBuilder/index.js'

for (const [version, failure] of [
    ['mainnet', 'network error'], ['testnet', 'network error'],
    ['mainnet', 'HTML block page'], ['mainnet', 'wrong transaction ID'],
]) {
    test(`${version} deposit remains signable after a primary explorer ${failure}`, async t => {
        const network = version === 'testnet' ? networks.testnet : networks.bitcoin
        const apiPath = version === 'testnet' ? '/testnet/api' : '/api'
        const key = Buffer.alloc(32, 9)
        const publicKey = ecc.pointFromScalar(key)
        const account = payments.p2wpkh({ pubkey: publicKey, network })
        const previous = new Transaction()
        previous.addInput(Buffer.alloc(32), 0xffffffff)
        previous.addOutput(account.output, 30_000n)
        const other = previous.clone()
        other.locktime = 1
        const responses = new Map([
            [`${apiPath}/address/${account.address}/utxo`, [
                { txid: previous.getId(), vout: 0, value: 30_000, status: { confirmed: true } },
            ]],
            [`${apiPath}/tx/${previous.getId()}/hex`, previous.toHex()],
            [`${apiPath}/fee-estimates`, { 1: 2.5 }],
        ])
        const calls = t.mock.method(axios, 'get', async url => {
            const { hostname, pathname } = new URL(url)
            if (hostname === 'mempool.space') {
                if (pathname.endsWith('/hex') && failure === 'HTML block page') return { data: '<html>Blocked</html>' }
                if (pathname.endsWith('/hex') && failure === 'wrong transaction ID') return { data: other.toHex() }
                throw new axios.AxiosError('Network Error', 'ERR_NETWORK')
            }
            assert.equal(hostname, 'blockstream.info')
            assert.ok(responses.has(pathname), pathname)
            return { data: responses.get(pathname) }
        })

        assert.equal(await bitcoinExplorer.fetchBalance(account.address, version), 30_000n)
        const { psbt, inputsToSign, fee } = await transactionBuilder({
            userAddress: account.address, depositAddress: account.address, amount: 5_000n, memo: 'abc', version,
        })
        assert.deepEqual(inputsToSign, [{ address: account.address, sigHash: 1, signingIndexes: [0] }])
        psbt.signInput(0, { publicKey, sign: hash => ecc.sign(hash, key) })
        psbt.finalizeAllInputs()
        assert.equal(psbt.extractTransaction().outs[0].value, 5_000n)
        assert.equal(psbt.getFee(), fee)
        assert.ok(Number(fee) >= psbt.extractTransaction().virtualSize() * 2.5)
        const previousTxRequests = calls.mock.calls.map(call => call.arguments[0]).filter(url => url.endsWith('/hex'))
        assert.deepEqual(previousTxRequests, ['mempool.space', 'blockstream.info'].map(host => (
            `https://${host}${apiPath}/tx/${previous.getId()}/hex`
        )))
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

test('a four-second primary can win after the fallback starts and fails at three seconds', async t => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 0 })
    const requests = []
    t.mock.method(axios, 'get', (url, { timeout }) => {
        const host = new URL(url).hostname
        requests.push([host, Date.now()])
        if (host === 'blockstream.info') throw new Error('Fallback unavailable')
        return new Promise((resolve, reject) => {
            if (timeout && timeout < 4_000) setTimeout(() => reject(new Error('Primary timed out')), timeout)
            setTimeout(() => resolve({ data: [{ value: 123, status: { confirmed: true } }] }), 4_000)
        })
    })
    const balance = bitcoinExplorer.fetchBalance('address', 'mainnet', 10_000)
    const result = Promise.allSettled([balance])
    t.mock.timers.tick(3_000)
    await flushPromises()
    assert.deepEqual(requests, [['mempool.space', 0], ['blockstream.info', 3_000]])
    t.mock.timers.tick(1_000)
    assert.deepEqual(await result, [{ status: 'fulfilled', value: 123n }])
})

test('a valid fallback balance finishes the read and aborts the pending primary', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    let primaryAborted = false
    t.mock.method(axios, 'get', (url, { signal }) => {
        if (new URL(url).hostname === 'blockstream.info') return { data: [] }
        return new Promise((_, reject) => signal.addEventListener('abort', () => {
            primaryAborted = true
            reject(new axios.CanceledError())
        }, { once: true }))
    })
    const result = bitcoinExplorer.fetchBalance('address', 'mainnet', 10_000)
    t.mock.timers.tick(3_000)
    assert.equal(await result, 0n)
    assert.ok(primaryAborted)
})

test('pending reads on both hosts stop at the caller’s deadline', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] })
    const signals = []
    t.mock.method(axios, 'get', (_, { signal }) => {
        signals.push(signal)
        return new Promise((_, reject) => signal.addEventListener('abort', () => reject(new axios.CanceledError()), { once: true }))
    })
    const result = assert.rejects(bitcoinExplorer.fetchFeeRate('mainnet', 500), { code: 'ECONNABORTED' })
    t.mock.timers.tick(250)
    assert.equal(signals.length, 2)
    assert.ok(signals.every(signal => !signal.aborted))
    t.mock.timers.tick(250)
    await result
    assert.ok(signals.every(signal => signal.aborted))
})

test('provider cancellation ends a read without starting another request', async t => {
    const cancelled = new axios.CanceledError()
    const calls = t.mock.method(axios, 'get', async () => { throw cancelled })
    await assert.rejects(bitcoinExplorer.fetchUtxos('address', 'mainnet'), error => error === cancelled)
    assert.equal(calls.mock.callCount(), 1)
})

test('Blockstream prefers the next-block target, then the two after it', async t => {
    let estimates
    t.mock.method(axios, 'get', async () => ({ data: estimates }))
    const explorer = new BitcoinExplorer([new BlockstreamProvider()])
    for (const [fees, expected] of [
        [{ 1: 4, 2: 3, 3: 2 }, 4], [{ 2: 3, 3: 2 }, 3], [{ 3: 2.5 }, 2.5], [{ 1: -1, 2: 0.5 }, 1],
    ]) {
        estimates = fees
        assert.equal(await explorer.fetchFeeRate('mainnet'), expected)
    }
    estimates = { 6: 9, 144: 1 }
    await assert.rejects(explorer.fetchFeeRate('mainnet'), /Invalid Bitcoin fee rate/)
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
        return { data: hostname === 'mempool.space' ? { fastestFee: 2, minimumFee: 3 } : { 1: 0.5 } }
    })

    assert.equal(await bitcoinExplorer.fetchFeeRate('mainnet'), 3)
    const blockstreamFirst = new BitcoinExplorer([new BlockstreamProvider(), new MempoolProvider()])
    assert.equal(await blockstreamFirst.fetchFeeRate('mainnet'), 1)
    assert.deepEqual(requests, ['mempool.space', 'blockstream.info'])
})
