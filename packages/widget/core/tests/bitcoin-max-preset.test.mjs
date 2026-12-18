import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'
import axios from 'axios'
import { NetworkType } from '@layerswap/widget-types'
import * as units from '@layerswap/utils/common'
import { amountPresets, loadSource } from './helpers/source.mjs'
import { buildPsbt, estimateBitcoinFees } from '../../../wallets/adapters/bitcoin/dist/esm/transferProvider/transactionBuilder/buildPsbt.js'
import { bitcoinMemo } from '../../../wallets/adapters/bitcoin/dist/esm/transferProvider/bitcoinMemo.js'

const bitcoinRequire = createRequire(new URL('../../../wallets/adapters/bitcoin/package.json', import.meta.url))
const { address, networks, Transaction } = bitcoinRequire('bitcoinjs-lib')
const { resolveGasBalanceBudget } = loadSource('lib/gases/resolveGasBalanceBudget.ts')
const { BitcoinGasProvider } = loadSource('../../../wallets/adapters/bitcoin/src/bitcoinGasProvider.ts', {
  './transferProvider/bitcoinMemo.js': { bitcoinMemo },
  './service/connectedPublicKey.js': { connectedPublicKey: () => undefined },
  './transferProvider/transactionBuilder/buildPsbt.js': { estimateBitcoinFees },
  '@layerswap/utils/common': units,
  '@layerswap/utils': { isTestnetApi: () => false },
  '@layerswap/widget-types': { NetworkType, ErrorHandler: error => assert.fail(error.message) },
})
const token = { symbol: 'BTC', decimals: 8 }
const network = { name: 'BITCOIN_MAINNET', type: NetworkType.Bitcoin, token }
const unit = 1e8

function mockBitcoinWallet(t, values, feeRate) {
  const balance = values.reduce((total, value) => total + value, 0) / unit
  const witness = Buffer.from('0014' + '11'.repeat(20), 'hex')
  const userAddress = address.fromOutputScript(witness, networks.bitcoin)
  const previous = new Transaction()
  previous.addInput(Buffer.alloc(32, 9), 0xffffffff)
  for (const value of values) previous.addOutput(witness, BigInt(value))
  const fees = { fastestFee: feeRate, minimumFee: 1 }
  t.mock.method(axios, 'get', async url => {
    if (url.endsWith('/fees/recommended')) return { data: fees }
    if (url.endsWith('/utxo')) return { data: values.map((value, vout) => ({ txid: previous.getId(), vout, value })) }
    if (url.endsWith('/hex')) return { data: previous.toHex() }
    assert.fail('Unexpected request: ' + url)
  })
  const provider = new BitcoinGasProvider()
  const estimateGas = amount => provider.getGas({ address: userAddress, network, token, amount })
  const params = {
    userAddress, depositAddress: 'bc1plxa9q77gz9r33g8pd4c2ygzezchjffuedtzdrkclyceseyw8v80qasmquf',
    memo: bitcoinMemo('69420'), version: 'mainnet',
  }
  return { balance, fees, estimateGas, params }
}

test('Bitcoin confirmation retains the fee buffer while the deposit memo is unknown', async t => {
  const { balance, fees, estimateGas, params } = mockBitcoinWallet(t, [500000, 500000], 50)
  const preset = { network, token, balance: { amount: balance }, limit: 1, estimateGas }
  const reviewed = await amountPresets.calculatePresetAmount(preset)
  assert.equal(reviewed, '0.00989494')

  fees.fastestFee = 51
  const actualDeposit = { ...params, memo: bitcoinMemo('22911311;') }
  await assert.rejects(buildPsbt({ ...actualDeposit, amount: 989494 }), /Insufficient funds/)
  const confirmed = await amountPresets.calculatePresetAmount({ ...preset, probeAmount: reviewed, preserveAmount: true })
  assert.equal(confirmed, '0.00989283')
  const { psbt } = await buildPsbt({ ...actualDeposit, amount: Math.round(Number(confirmed) * unit) })
  assert.equal(psbt.inputCount, 2)
})

test('Bitcoin Max settles on a funded candidate across a stable input-count fee boundary', async t => {
  const values = [4937, 5907, 6287, 6687, 6797, 7207, 7237, 7367, 7617, 7887]
  const { balance, estimateGas, params } = mockBitcoinWallet(t, values, 70)
  const smaller = await buildPsbt({ ...params, amount: 12023 })
  const larger = await estimateBitcoinFees({ ...params, amount: 19092 })
  assert.equal(smaller.psbt.inputCount, 9)
  assert.ok(larger.requiredFee > smaller.requiredFee)
  await assert.rejects(buildPsbt({ ...params, amount: 19092 }), /Insufficient funds/)

  for (const probeAmount of [undefined, '0.00010000', '0.00012023', '0.00019092']) {
    const probes = []
    let gas
    const result = await amountPresets.calculatePresetAmount({
      network, token, balance: { amount: balance }, minimum: 10000 / unit, limit: 1, probeAmount,
      estimateGas: async amount => {
        probes.push(Math.round(amount * unit))
        gas = await estimateGas(amount)
        return gas
      },
    })
    assert.equal(result, '0.00012023')
    assert.ok(probes.length <= 4, 'the solver keeps its bounded request count')
    assert.ok(probes.includes(19092), 'Max attempts the larger target before settling')
    assert.equal(probes.at(-1), 12023, 'the returned amount owns the final fee snapshot')
    assert.equal(Math.round(gas.gas * unit), Number(smaller.fee))
    assert.ok(Number(result) + resolveGasBalanceBudget(gas) <= balance)
  }
})

for (const [reason, changedFee] of [
  ['actual fee', { gas: 0.7, requiredFee: 0.1 }],
  ['fee cap', { gas: 0.1, requiredFee: 0.1, maxFee: 0.7 }],
  ['account reserve', { gas: 0.1, requiredFee: 0.1, reserve: 0.7 }],
]) {
  test(`Bitcoin Max rechecks a retained candidate after its ${reason} increases`, async () => {
    const probes = []
    await assert.rejects(amountPresets.calculatePresetAmount({
      network, token, balance: { amount: 1 }, limit: 1,
      estimateGas: async amount => {
        probes.push(amount)
        if (probes.length === 4) return { token, ...changedFee }
        const fee = amount > 0.5 ? 0.6 : 0.1
        return { token, gas: fee, requiredFee: fee }
      },
    }), /fees are changing/)
    assert.equal(probes.length, 4)
    assert.equal(probes[1], probes[3], 'the last probe rechecks the previously funded amount')
  })
}

for (const reason of ['unaffordable', 'below minimum']) {
  test(`Bitcoin Max never retains a target that is ${reason}`, async () => {
    let reads = 0
    await assert.rejects(amountPresets.calculatePresetAmount({
      network, token, balance: { amount: 1 }, limit: 1, minimum: reason === 'below minimum' ? 0.5 : 0,
      estimateGas: async amount => {
        reads++
        if (amount > 0.5) return { token, gas: 0.6, requiredFee: 0.6 }
        return { token, gas: reason === 'unaffordable' ? 0.7 : 0.1, requiredFee: 0.1 }
      },
    }), /fees are changing/)
    assert.equal(reads, 4)
  })
}

test('Bitcoin Max keeps an affordable increase within the route maximum', async () => {
  const probes = []
  const result = await amountPresets.calculatePresetAmount({
    network, token, balance: { amount: 1 }, minimum: 0.1, limit: 0.8, probeAmount: '0.3',
    estimateGas: async amount => {
      probes.push(amount)
      return { token, gas: 0.1, requiredFee: 0.1 }
    },
  })
  assert.equal(result, '0.8')
  assert.deepEqual(probes, [0.3, 0.8])
})
