import assert from 'node:assert/strict'
import test from 'node:test'
import { amountPresets, loadSource } from './helpers/source.mjs'
const { getFeeEstimate, resolveGasBalanceBudget } = loadSource('lib/gases/resolveGasBalanceBudget.ts')
const depositTransfer = loadSource('lib/gases/depositTransfer.ts', {
  '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
})
const token = { symbol: 'NATIVE', decimals: 8 }
const network = { name: 'source', token }

test('Max converges when a fee includes an unspendable remainder', async () => {
  for (const probeAmount of ['0.00009362', '0.00009363', undefined]) {
    const probes = []
    const result = await amountPresets.calculatePresetAmount({
      network, token, balance: { amount: 10000n }, limit: 100_000_000n, probeAmount,
      estimateGas: async amount => {
        probes.push(amount)
        const withChange = 10000n - amount - 344n >= 294n
        return { token, gas: withChange || amount > 9718n ? 344n : 10000n - amount,
          requiredFee: withChange || amount > 9718n ? 344n : 282n }
      },
    })
    assert.equal(result, '0.00009712')
    assert.ok(probes.length <= 4)
  }
})

test('Half settles on an affordable amount across a Bitcoin input boundary', async () => {
  const probes = []
  const result = await amountPresets.calculatePresetAmount({
    network, token, balance: { amount: 17920n }, limit: 100_000_000n,
    minimum: 5000n, mode: 'half',
    estimateGas: async amount => {
      probes.push(amount)
      // A larger transfer needs a third input, raising its fee at the same fee rate.
      const usesTwoInputs = amount <= 7867n
      return {
        token,
        gas: usesTwoInputs ? 1616n : 2142n,
        requiredFee: usesTwoInputs ? 1442n : 2142n,
      }
    },
  })
  assert.equal(result, '0.00007867')
  assert.deepEqual(probes, [17920n, 7867n])
})

test('affordability covers total fees without buffering an absorbed remainder', () => {
  assert.deepEqual(getFeeEstimate({ gas: 637n, requiredFee: 282n }), {
    transactionFee: 637n, bufferedFee: 288n, margin: 6n,
  })
  assert.equal(resolveGasBalanceBudget({ gas: 637n, requiredFee: 282n }), 637n)
  assert.equal(resolveGasBalanceBudget({ gas: 282n, requiredFee: 282n }), 288n, 'the buffer rounds up')
  assert.equal(resolveGasBalanceBudget({ gas: 100n, maxFee: 200n, reserve: 300n }), 504n)
  assert.equal(resolveGasBalanceBudget({ gas: 100n, reserve: 300n }), 402n)
})

test('a required fee cannot hide an unaffordable actual fee', async () => {
  await assert.rejects(amountPresets.calculatePresetAmount({
    network, token, balance: { amount: 100n }, limit: 100n,
    estimateGas: async () => ({ token, gas: 200n, requiredFee: 1n }),
  }), /fees are changing/)
})

test('zero base units are authoritative even when the display amount is positive', () => {
  const action = { type: 'transfer', amount: 0.00009363, to_address: 'recipient', amount_in_base_units: '0' }
  const amountOf = (change, on = network, of = token) => depositTransfer.resolveDepositTransfer({ ...action, ...change }, on, of, 'sender')?.amount
  assert.equal(amountOf({}), 0n)
  assert.equal(amountOf({ amount_in_base_units: undefined }), undefined)
  assert.equal(amountOf({ amount_in_base_units: '9999' }), 9999n)
  const evm = { ...network, type: 'evm' }
  assert.equal(amountOf({}, evm), 0n, 'zero is the exact native value of an EVM call')
  assert.equal(amountOf({}, evm, { ...token, contract: '0xtoken' }), 0n)
})

test('a base-unit-only transfer retains its transaction for gas estimation', () => {
  const action = { type: 'transfer', to_address: 'recipient', call_data: '0xabc', amount_in_base_units: '12345' }
  assert.deepEqual(depositTransfer.resolveDepositTransfer(action, network, token, 'sender'), {
    amount: 12345n, transaction: { recipientAddress: 'recipient', callData: '0xabc' },
  })
  assert.equal(depositTransfer.resolveDepositTransfer({ ...action, amount: 1, amount_in_base_units: '1.9' },
    network, token, 'sender'), undefined)
  assert.equal(depositTransfer.resolveDepositTransfer({ ...action, token: { ...token, decimals: 6 } },
    network, token, 'sender'), undefined)
})

test('deposit transfer preserves recipient, memo and amount on any network', () => {
  const action = { type: 'transfer', step: 'transfer', amount: 0.00009363, to_address: 'recipient',
    from_address: 'sender', call_data: '22911311;', amount_in_base_units: '9363', network, token }
  const result = depositTransfer.resolveDepositTransfer(action, network, token, 'sender')
  assert.deepEqual(result, { amount: 9363n, transaction: { recipientAddress: 'recipient', callData: '22911311;' } })
  assert.equal(depositTransfer.resolveDepositTransfer(action, { name: 'other' }, token, 'sender'), undefined)
  assert.equal(depositTransfer.resolveDepositTransfer(action, network, token, 'other'), undefined)
})

test('a planned Bitcoin transfer that spends the whole balance is not out of gas', () => {
  const { resolveGasWarning } = loadSource('lib/gases/resolveGasWarning.ts')
  const args = { network, token, amount: 6041n,
    balances: [{ network: network.name, token: token.symbol, amount: 6252n, isNativeCurrency: true }],
    minAllowedAmount: 100n, maxAllowedAmount: 100_000_000n,
    gasData: { token, gas: 211n, requiredFee: 211n }, hasTransaction: true }
  assert.equal(resolveGasWarning(args).outOfGas, false)
  assert.equal(resolveGasWarning({ ...args, amount: 6042n }).outOfGas, true)
  assert.equal(resolveGasWarning({ ...args, hasTransaction: false }).outOfGas, true)
  assert.equal(resolveGasWarning({ ...args, gasData: { token, gas: 211n } }).outOfGas, true)
})
