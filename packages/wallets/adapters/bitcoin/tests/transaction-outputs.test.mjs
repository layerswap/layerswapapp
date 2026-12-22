import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import axios from 'axios'
import { address, networks, Transaction, Psbt } from 'bitcoinjs-lib'
import { buildPsbt, estimateBitcoinFees } from '../dist/esm/transferProvider/transactionBuilder/buildPsbt.js'
import { dustThreshold } from '../dist/esm/transferProvider/transactionBuilder/outputPolicy.js'
import { estimateHomogeneousFee } from '../dist/esm/transferProvider/transactionBuilder/estimateFee.js'
import { requireBitcoinInputType, signedInputTemplate } from '../dist/esm/transferProvider/transactionBuilder/inputScripts.js'

const witness = Buffer.from('0014' + '11'.repeat(20), 'hex')
const taproot = Buffer.from('5120' + '22'.repeat(32), 'hex')
const userAddress = address.fromOutputScript(witness, networks.bitcoin)
const depositAddress = address.fromOutputScript(taproot, networks.bitcoin)
const params = { userAddress, depositAddress, amount: 5464n, memo: '10f2c', version: 'mainnet', feeRate: 1 }

async function withUtxo(total, run) {
  const previous = new Transaction()
  previous.addInput(Buffer.alloc(32), 0xffffffff)
  previous.addOutput(witness, BigInt(total))
  const original = axios.get
  axios.get = async url => {
    if (url.endsWith('/utxo')) return { data: [{ txid: previous.getId(), vout: 0, value: Number(total) }] }
    if (url.endsWith('/hex')) return { data: previous.toHex() }
    throw new Error('Unexpected request: ' + url)
  }
  try { await run() } finally { axios.get = original }
}

function requiredFee(amount, change) {
  const scripts = [taproot, Buffer.from('6a053130663263', 'hex'), ...(change ? [witness] : [])]
  return estimateHomogeneousFee(1, signedInputTemplate('p2wpkh'), scripts, 1)
}

test('dust thresholds follow script types and exempt OP_RETURN', () => {
  for (const [hex, threshold] of [
    ['0014' + '11'.repeat(20), 294n], ['5120' + '11'.repeat(32), 330n],
    ['0020' + '11'.repeat(32), 330n], ['a914' + '11'.repeat(20) + '87', 540n],
    ['76a914' + '11'.repeat(20) + '88ac', 546n], ['6a', 0n],
  ]) {
    const script = Buffer.from(hex, 'hex')
    assert.equal(dustThreshold(script), threshold)
  }
})

test('reported amounts preserve deposit and never produce dust change', async () => {
  for (const amount of [5464n, 5400n]) {
    for (const remainder of [0n, 1n, 293n, 294n, 295n]) {
      const fee = requiredFee(amount, true)
      const total = amount + fee + remainder
      await withUtxo(total, async () => {
        const result = await buildPsbt({ ...params, amount })
        assert.equal(result.psbt.txOutputs[0].value, amount)
        assert.equal(result.psbt.txOutputs[1].value, 0n)
        assert.equal(result.psbt.txOutputs.length, remainder >= 294n ? 3 : 2)
        assert.equal(result.fee, total - result.psbt.txOutputs.reduce((sum, o) => sum + o.value, 0n))
        for (const output of result.psbt.txOutputs) assert.ok(output.value >= dustThreshold(output.script))
      })
    }
  }
})

test('exact no-change funding succeeds; underfunded signing fails but Max can estimate', async () => {
  await withUtxo(params.amount + requiredFee(params.amount, false), async () => {
    assert.equal((await buildPsbt(params)).psbt.txOutputs.length, 2)
  })
  await withUtxo(params.amount, async () => {
    await assert.rejects(buildPsbt(params), /Insufficient funds/)
    assert.ok((await estimateBitcoinFees(params)).fee > 0n)
  })
})

test('fee service failures and invalid amounts cannot produce a signable draft', async () => {
  const original = axios.get
  axios.get = async () => { throw new Error('Fee service unavailable') }
  try {
    await assert.rejects(buildPsbt({ ...params, feeRate: undefined }), /Fee service unavailable/)
  } finally { axios.get = original }
  await assert.rejects(buildPsbt({ ...params, amount: 1n }), /dust limit/)
  for (const feeRate of [0, -1, Number.NaN]) {
    await assert.rejects(buildPsbt({ ...params, feeRate }), /Invalid Bitcoin fee rate/)
  }
})

test('UTXOs that disagree with their previous transaction or account cannot be spent', async () => {
  const previous = new Transaction()
  previous.addInput(Buffer.alloc(32), 0xffffffff)
  previous.addOutput(witness, 20000n)
  previous.addOutput(taproot, 20000n)
  const other = new Transaction()
  other.addInput(Buffer.alloc(32, 1), 0xffffffff)
  other.addOutput(witness, 20000n)
  const cases = [
    [{ txid: previous.getId(), vout: 0, value: 30000 }, previous, /does not match its previous transaction or account/],
    [{ txid: previous.getId(), vout: 1, value: 20000 }, previous, /does not match its previous transaction or account/],
    [{ txid: previous.getId(), vout: 2, value: 20000 }, previous, /does not match its previous transaction or account/],
    [{ txid: previous.getId(), vout: 0, value: 20000 }, other, /does not match its id/],
  ]
  const original = axios.get
  try {
    for (const [utxo, served, error] of cases) {
      axios.get = async url => {
        if (url.endsWith('/utxo')) return { data: [utxo] }
        if (url.endsWith('/hex')) return { data: served.toHex() }
        throw new Error('Unexpected request: ' + url)
      }
      await assert.rejects(buildPsbt(params), error)
    }
  } finally { axios.get = original }
})

test('fee estimate covers finalized SegWit and Taproot sizes including the real memo', () => {
  for (const inputScript of [witness, taproot]) {
    for (const memoLength of [0, 80]) {
      const memo = Buffer.concat([Buffer.from(memoLength > 75 ? [0x6a, 0x4c, memoLength] : [0x6a, memoLength]), Buffer.alloc(memoLength)])
      const outputs = [[taproot, 5000n], [memo, 0n], [witness, 1000n]]
      const signed = new Transaction()
      signed.addInput(Buffer.alloc(32), 0)
      for (const [script, value] of outputs) signed.addOutput(script, value)
      signed.setWitness(0, inputScript === witness ? [Buffer.alloc(73), Buffer.alloc(33)] : [Buffer.alloc(65)])
      const template = signedInputTemplate(requireBitcoinInputType(inputScript))
      const scripts = outputs.map(([script]) => script)
      assert.equal(estimateHomogeneousFee(1, template, scripts, 1), BigInt(signed.virtualSize()))
      assert.equal(estimateHomogeneousFee(1, template, scripts, 1.1), BigInt(Math.ceil(signed.virtualSize() * 1.1)))
    }
  }
})

test('required fee excludes absorbed change and matches the final output shape', async () => {
  await withUtxo(10000, async () => {
    for (const [amount, change, fee, required] of [
      [9361n, 295n, 344n, 344n], [9362n, 294n, 344n, 344n],
      [9363n, undefined, 637n, 282n], [9712n, undefined, 288n, 282n],
    ]) {
      const result = await buildPsbt({ ...params, amount, memo: '15d994f;', feeRate: 2 })
      assert.equal(result.psbt.txOutputs[0].value, amount)
      assert.equal(result.psbt.txOutputs[2]?.value, change)
      assert.equal(result.fee, fee)
      assert.equal(result.requiredFee, required)
    }
  })
})

test('zero satoshis fall back to the decimal deposit amount', async () => {
  const { bitcoinSatoshis } = await import('../dist/esm/bitcoinAmount.js')
  assert.equal(bitcoinSatoshis(8005n, 0.00009363), 8005n)
  assert.equal(bitcoinSatoshis(0n, 0.00009363), 9363n)
  assert.equal(bitcoinSatoshis(0n, 0.000080059), 8005n)
  assert.equal(bitcoinSatoshis(0n, undefined), 0n)
})

test('the gas provider prices the sender memo, including dust absorbed into the total fee', async () => {
  const deps = {
    './transferProvider/bitcoinMemo.js': await import('../dist/esm/transferProvider/bitcoinMemo.js'),
    './bitcoinAmount.js': await import('../dist/esm/bitcoinAmount.js'),
    './service/connectedPublicKey.js': { connectedPublicKey: () => undefined },
    './transferProvider/transactionBuilder/buildPsbt.js': await import('../dist/esm/transferProvider/transactionBuilder/buildPsbt.js'),
    '@layerswap/utils': {
      isTestnetApi: () => false,
    },
    '@layerswap/widget-types': await import('@layerswap/widget-types'),
  }
  const source = readFileSync(new URL('../src/bitcoinGasProvider.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(name in deps, name)
    return deps[name]
  }, module, module.exports)
  const { BitcoinGasProvider } = module.exports
  const { bitcoinMemo } = await import('../dist/esm/transferProvider/bitcoinMemo.js')
  assert.equal(bitcoinMemo('22911311;'), '15d994f;')
  assert.equal(bitcoinMemo('22911311;preserved;tail'), '15d994f;preserved;tail')
  const token = { symbol: 'BTC', decimals: 8 }
  await withUtxo(10000, async () => {
    const original = axios.get
    axios.get = async url => url.endsWith('/fees/recommended')
      ? { data: { fastestFee: 2, minimumFee: 1 } } : original(url)
    try {
      const provider = new BitcoinGasProvider()
      const args = { address: userAddress, recipientAddress: depositAddress, token,
        network: { name: 'CUSTOM_BITCOIN', type: deps['@layerswap/widget-types'].NetworkType.Bitcoin, token, node_url: 'https://example.invalid' }, amount: 9363n }
      assert.equal(provider.supportsNetwork(args.network), true)
      const provisional = await provider.getGas(args)
      const exact = await provider.getGas({ ...args, callData: '22911311;' })
      assert.equal(provisional.gas, 338n)
      assert.equal(exact.gas, 637n)
      assert.equal(exact.requiredFee, 282n)
      const zeroUnits = await provider.getGas({ ...args, amount: 0n, depositAmount: 0.00009363, callData: '22911311;' })
      assert.deepEqual(zeroUnits, exact)
      const transaction = await buildPsbt({ ...params, amount: 9363n, memo: bitcoinMemo('22911311;'), feeRate: 2 })
      assert.equal(exact.gas, transaction.fee)
    } finally { axios.get = original }
  })
})

test('Bitcoin cancellation during preparation stops signing through the transfer provider', async () => {
  const { sendTransaction } = await import('../dist/esm/transferProvider/sendTransaction.js')
  const widgetTypes = await import('@layerswap/widget-types')
  const walletRejected = new Error('wallet rejected')
  let signingRequests = 0
  const connector = { getProvider: async () => ({ request: async () => {
    signingRequests++
    throw walletRejected
  } }) }
  const dependencies = {
    '@layerswap/widget-types': widgetTypes,
    '@bigmi/client': { getAccount: () => ({ connector }) },
    '@layerswap/utils': {
      JsonRpcClient: class {},
      isTestnetApi: () => false,
    },
    './sendTransaction': { sendTransaction },
    '../bitcoinAmount': await import('../dist/esm/bitcoinAmount.js'),
    './toTransferError': { toTransferError: error => error },
    '../service/getBitcoinConfig': { getBitcoinConfig: () => ({}) },
    '../service/connectedPublicKey': { connectedPublicKey: () => undefined },
  }
  const source = readFileSync(new URL('../src/transferProvider/createBitcoinTransfer.ts', import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', outputText)(name => {
    assert.ok(name in dependencies, name)
    return dependencies[name]
  }, module, module.exports)
  const provider = module.exports.createBitcoinTransfer()
  const network = { name: 'CUSTOM_BITCOIN', type: widgetTypes.NetworkType.Bitcoin }
  assert.equal(provider.supportsNetwork(network), true)

  await withUtxo(10000, async () => {
    const original = axios.get
    try {
      for (const cancel of [true, false]) {
        const controller = new AbortController()
        axios.get = async url => {
          if (url.endsWith('/fees/recommended')) return { data: { fastestFee: 1, minimumFee: 1 } }
          const response = await original(url)
          if (cancel && url.endsWith('/hex')) controller.abort()
          return response
        }
        await assert.rejects(provider.executeTransfer({
          network,
          selectedWallet: { address: userAddress },
          amount: 8005n, depositAddress, callData: '22911311;',
          onWalletPrompt: () => controller.signal.throwIfAborted(),
        }), error => error === (cancel ? controller.signal.reason : walletRejected))
        assert.equal(signingRequests, cancel ? 0 : 1)
      }
    } finally {
      axios.get = original
    }
  })
})

test('a wallet that changes the prepared transaction is rejected before broadcast', async () => {
  const { sendTransaction } = await import('../dist/esm/transferProvider/sendTransaction.js')
  for (const mutate of [
    p => p.addOutput({ script: p.txOutputs[0].script, value: 1n }),
    p => p.addInput({ hash: '33'.repeat(32), index: 1 }),
    p => p.setInputSequence(0, 1),
    p => p.setLocktime(1),
  ]) {
    const connector = {
      getProvider: async () => ({
        request: async ({ params }) => {
          const changed = Psbt.fromHex(params.psbt)
          mutate(changed)
          return changed.toHex()
        },
      }),
    }
    const rpcClient = { call: async () => assert.fail('changed transaction was broadcast') }
    await withUtxo(10000, async () => {
      const original = axios.get
      axios.get = async url => url.endsWith('/fees/recommended')
        ? { data: { fastestFee: 1, minimumFee: 1 } } : original(url)
      try {
        await assert.rejects(sendTransaction({
          amount: 8005n, userAddress, depositAddress, callData: '22911311;', connector, rpcClient,
        }), /changed the prepared/)
      } finally {
        axios.get = original
      }
    })
  }
})
