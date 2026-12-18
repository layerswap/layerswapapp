import assert from 'node:assert/strict'
import test from 'node:test'
import { amountPresets, loadSource } from './helpers/source.mjs'
const { resolveGasBalanceBudget } = loadSource('lib/gases/resolveGasBalanceBudget.ts')
const depositTransfer = loadSource('lib/gases/depositTransfer.ts', {
  '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
})
const token = { symbol: 'NATIVE', decimals: 8 }
const network = { name: 'source', token }
const unit = 1e8

test('Max converges when a fee includes an unspendable remainder', async () => {
  for (const probeAmount of ['0.00009362', '0.00009363', undefined]) {
    const probes = []
    const result = await amountPresets.calculatePresetAmount({
      network, token, balance: { amount: 10000 / unit }, limit: 1, probeAmount,
      estimateGas: async amount => {
        const sats = Math.round(amount * unit)
        probes.push(sats)
        const withChange = 10000 - sats - 344 >= 294
        return { token, gas: (withChange || sats > 9718 ? 344 : 10000 - sats) / unit,
          requiredFee: (withChange || sats > 9718 ? 344 : 282) / unit }
      },
    })
    assert.equal(result, '0.00009712')
    assert.ok(probes.length <= 4)
  }
})

test('Half settles on an affordable amount across a Bitcoin input boundary', async () => {
  const probes = []
  const result = await amountPresets.calculatePresetAmount({
    network, token, balance: { amount: 17920 / unit }, limit: 1,
    minimum: 5000 / unit, mode: 'half',
    estimateGas: async amount => {
      const sats = Math.round(amount * unit)
      probes.push(sats)
      // A larger transfer needs a third input, raising its fee at the same fee rate.
      const usesTwoInputs = sats <= 7867
      return {
        token,
        gas: (usesTwoInputs ? 1616 : 2142) / unit,
        requiredFee: (usesTwoInputs ? 1442 : 2142) / unit,
      }
    },
  })
  assert.equal(result, '0.00007867')
  assert.deepEqual(probes, [17920, 7867])
})

test('affordability covers total fees without buffering an absorbed remainder', () => {
  assert.equal(resolveGasBalanceBudget({ gas: 637 / unit, requiredFee: 282 / unit }), 637 / unit)
  assert.equal(resolveGasBalanceBudget({ gas: 282 / unit, requiredFee: 282 / unit }), 282 / unit * 1.02)
  assert.equal(resolveGasBalanceBudget({ gas: 1, maxFee: 2, reserve: 3 }), 5.04)
  assert.equal(resolveGasBalanceBudget({ gas: 1, reserve: 3 }), 4.02)
})

test('a required fee cannot hide an unaffordable actual fee', async () => {
  await assert.rejects(amountPresets.calculatePresetAmount({
    network, token, balance: { amount: 1 }, limit: 1,
    estimateGas: async () => ({ token, gas: 2, requiredFee: 0.01 }),
  }), /fees are changing/)
})

test('confirmation keeps a reviewed Bitcoin amount only while its full fee and reserve fit', async () => {
  const confirm = gas => amountPresets.calculatePresetAmount({
    network, token, balance: { amount: 10000 / unit }, limit: 1,
    probeAmount: '0.00009363', preserveAmount: true,
    estimateGas: async () => ({ token, gas, requiredFee: 282 / unit, reserve: 100 / unit }),
  })
  assert.equal(await confirm(537 / unit), '0.00009363')
  await assert.rejects(confirm(638 / unit), /fees are changing/)
})

test('a gas floor retains the required fee without buffering an absorbed remainder', () => {
  const gas = { token, gas: 637 / unit, requiredFee: 282 / unit }
  const effective = amountPresets.withGasFloor(gas, { token, gas: 100 / unit, reserve: 50 / unit })
  assert.equal(effective.requiredFee, gas.requiredFee)
  assert.equal(resolveGasBalanceBudget(effective), 687 / unit)
})

test('deposit transfer preserves recipient, memo and amount on any network', () => {
  const action = { type: 'transfer', step: 'transfer', amount: 0.00009363, to_address: 'recipient',
    from_address: 'sender', call_data: '22911311;', amount_in_base_units: '0', network, token }
  const result = depositTransfer.resolveDepositTransfer(action, network, token, 'sender')
  assert.deepEqual(result, { amount: action.amount, transaction: {
    recipientAddress: 'recipient', callData: '22911311;', amountInBaseUnits: '0',
  } })
  assert.equal(depositTransfer.resolveDepositTransfer(action, { name: 'other' }, token, 'sender'), undefined)
  assert.equal(depositTransfer.resolveDepositTransfer(action, network, token, 'other'), undefined)
})

test('a planned Bitcoin transfer that spends the whole balance is not out of gas', () => {
  const { default: useOutOfGas } = loadSource('lib/gases/useOutOfGas.ts', {
    './useSWRGas': { default: () => ({}) }, './resolveGasBalanceBudget': { resolveGasBalanceBudget },
    '@layerswap/widget-types': { NetworkType: { EVM: 'evm' } },
  })
  const args = { network, token, amount: 6041 / unit,
    balances: [{ network: network.name, token: token.symbol, amount: 6252 / unit, isNativeCurrency: true }],
    minAllowedAmount: 0.000001, maxAllowedAmount: 1,
    gasEstimate: { gasData: { token, gas: 211 / unit, requiredFee: 211 / unit } },
    transaction: { recipientAddress: 'recipient', callData: 'memo' } }
  assert.equal(useOutOfGas(args).outOfGas, false)
  assert.equal(useOutOfGas({ ...args, amount: 6042 / unit }).outOfGas, true)
  assert.equal(useOutOfGas({ ...args, transaction: undefined }).outOfGas, true)
  assert.equal(useOutOfGas({ ...args, gasEstimate: { gasData: { token, gas: 211 / unit } } }).outOfGas, true)
})
