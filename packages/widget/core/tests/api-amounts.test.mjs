import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'
import { routeTransforms } from './helpers/source.mjs'
import { formatDecimalAmount } from '@layerswap/utils/common'
import { depositActionUnits } from '../dist/esm/helpers/depositActions.js'

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith('/AppSettings')) return {
      url: 'data:text/javascript,export default { LayerswapApiUri: "https://api.test", LayerswapApiKeys: { mainnet: "test" } }', shortCircuit: true,
    }
    if (specifier === './json' && context.parentURL?.endsWith('?legacy')) {
      return nextResolve('./json.js?legacy', context)
    }
    if (specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/dist/esm/')) {
      return nextResolve(specifier + '.js', context)
    }
    return nextResolve(specifier, context)
  },
})
after(() => hooks.deregister())
const { default: Client } = await import('../dist/esm/lib/apiClients/layerSwapApiClient.js')
const { resolveDepositTransfer } = await import('../dist/esm/lib/gases/depositTransfer.js')

function clientFor(data, status = 200, ApiClient = Client) {
  const client = new ApiClient()
  client._authInterceptor.defaults.adapter = async config => ({ config, data, status, headers: {} })
  return client
}

test('creation, polling and limits keep exact decimals without JSON reviver source text', async t => {
  const parse = JSON.parse
  t.mock.method(JSON, 'parse', (json, reviver) => parse(json, reviver && function (key, value) {
    return reviver.call(this, key, value)
  }))
  const { default: LegacyClient } = await import('../dist/esm/lib/apiClients/layerSwapApiClient.js?legacy')
  const exact = '0.040628320751147058'
  const raw = `{"data":{"swap":{"requested_amount":${exact},"id":"id"},"quote":{"requested_amount":1.2}}}`
  const client = clientFor(raw, 200, LegacyClient)
  for (const response of [await client.CreateSwapAsync({}), await client.fetcher('/swaps/id?exclude_deposit_actions=true')]) {
    assert.deepEqual(response.data.swap, { id: 'id', requested_amount: exact })
    assert.equal(response.data.quote.requested_amount, 1.2)
  }
  const limits = clientFor('{"data":{"max_amount":0.999999999999999999,"min_amount":0.1000000000000000001}}', 200, LegacyClient)
  const { data } = await limits.fetcher('/limits')
  assert.equal(routeTransforms.resolveRouteLimits(data, 18).maxAmount, 999999999999999999n)
  assert.equal(routeTransforms.resolveRouteLimits(data, 18).minAmount, 100000000000000001n)
  const btc = clientFor('{"data":[{"type":"transfer","network":{"type":"bitcoin"},"amount_in_base_units":"0","amount":0.00009363}]}', 200, LegacyClient)
  assert.equal(depositActionUnits((await btc.GetDepositActionsAsync('id')).data[0]), 9363n)
  assert.equal(await clientFor('invalid', 200, LegacyClient).fetcher('/swaps/id'), 'invalid')
})

test('only legacy Bitcoin transfers with exact decimal text replace the zero placeholder', async () => {
  const action = '{"type":"transfer","step":"deposit","amount":0.00009363,"amount_in_base_units":"0","network":{"type":"bitcoin","name":"BTC"},"to_address":"recipient"}'
  const client = clientFor(`{"data":{"swap":{"id":"id","requested_amount":1},"deposit_actions":[${action}]}}`)
  for (const { data } of [await client.CreateSwapAsync({}), await client.GetSwapAsync('id')]) {
    const [transfer] = data.deposit_actions
    assert.equal(depositActionUnits(transfer), 9363n)
    assert.equal(resolveDepositTransfer(transfer, transfer.network, { symbol: 'BTC' }, 'sender').amount, 9363n)
    assert.equal(transfer.amount, 0.00009363)
  }
  const actions = [
    action, action.replace('0.00009363', '"9.363e-5"'), action.replace('"0"', '"9999"'),
    action.replace('bitcoin', 'evm'), action.replace('bitcoin', 'other'),
    action.replace('0.00009363', '0.000093630000000000001'), action.replace('0.00009363', '-1'),
    action.replace('"amount_in_base_units":"0",', ''), action.replace('transfer', 'manual_transfer'), action.replace('deposit', 'approve'),
  ]
  const { data } = await clientFor(`{"data":[${actions.join(',')}]}`).GetDepositActionsAsync('id')
  assert.deepEqual(data.map(a => a.amount_in_base_units), ['9363', '9363', '9999', '0', '0', '0', '0', undefined, '0', '0'])
})

test('creation, polling and history preserve the original swap decimal and numeric quote fields', async () => {
  const exact = '0.040628320751147058'
  const swap = `{"id":"id","requested_amount":${exact},"source_token":{"decimals":18}}`
  const item = `{"swap":${swap},"quote":{"requested_amount":${exact},"fee":1.2}}`
  for (const url of ['/swaps', '/swaps/id', '/swaps/by_transaction_hash/0xabc', '/swaps/id?exclude_deposit_actions=true', '/swaps?page=1']) {
    const history = url.includes('page')
    const client = clientFor(`{"data":${history ? '[' + item + ']' : item}}`)
    const { data } = url === '/swaps' ? await client.CreateSwapAsync({}) : await client.fetcher(url)
    const result = history ? data[0] : data
    assert.equal(result.swap.requested_amount, exact)
    assert.deepEqual(result.quote, { requested_amount: Number(exact), fee: 1.2 })
    assert.deepEqual(JSON.parse(JSON.stringify(result)), result)
  }
})

test('redirects and repeated swaps use plain decimal text for tiny JSON amounts', async () => {
  const client = clientFor('{"data":{"swap":{"id":"id","requested_amount":1e-18,"source_token":{"decimals":18}}}}')
  const { data } = await client.GetSwapAsync('id')
  assert.equal(formatDecimalAmount(data.swap.requested_amount, data.swap.source_token.decimals), '0.000000000000000001')
})

test('display amounts stay separate from the wallet value even when both round to the same number', async () => {
  const client = clientFor('{"data":{"swap":{"id":"id","requested_amount":1,"source_token":{"decimals":18}},"deposit_actions":[{"type":"transfer","amount_in_base_units":"1000000000000000001"}]}}')
  const { data } = await client.GetSwapAsync('id')
  assert.equal(data.swap.requested_amount, '1')
  assert.equal(depositActionUnits(data.deposit_actions[0]), 1000000000000000001n)
})

test('excess precision stays visible to form validation for numeric and string responses', async () => {
  for (const amount of ['1.0000001', '"1.0000001"']) {
    const client = clientFor(`{"data":{"swap":{"id":"id","requested_amount":${amount},"source_token":{"decimals":6}}}}`)
    const { data } = await client.GetSwapAsync('id')
    assert.equal(formatDecimalAmount(data.swap.requested_amount, data.swap.source_token.decimals), '1.0000001')
  }
})

test('only base units authorize a transfer, including zero and large integers', async () => {
  const client = clientFor('{"data":[{"type":"transfer","amount":1.2},{"type":"transfer","amount":1.2,"amount_in_base_units":"0"},{"type":"transfer","amount":1.2,"amount_in_base_units":"40628320751147058"}]}')
  const { data } = await client.GetDepositActionsAsync('id')
  assert.deepEqual(data.map(depositActionUnits), [undefined, 0n, 40628320751147058n])
})

test('token limits keep all significant digits before rounding to base units', async () => {
  const client = clientFor('{"data":{"min_amount":0.1000000000000000001,"max_amount":1.000000000000000001,"min_amount_in_usd":50,"max_amount_in_usd":500}}')
  const { data } = await client.fetcher('/limits?source_token=ETH')
  assert.deepEqual(routeTransforms.resolveRouteLimits(data, 18), {
    minAmount: 100000000000000001n, maxAmount: 1000000000000000001n, minAmountInUsd: 50, maxAmountInUsd: 500,
  })
})

test('unrelated endpoints, HTTP errors and non-JSON bodies retain Axios defaults', async () => {
  const raw = '{"min_amount":1,"max_amount":2}'
  assert.deepEqual(await clientFor(raw).fetcher('/quote'), JSON.parse(raw))
  assert.deepEqual(await clientFor(raw, 400).fetcher('/limits'), JSON.parse(raw))
  assert.equal(await clientFor('invalid').fetcher('/swaps/id'), 'invalid')
})

test('response field rules apply only to the endpoint that owns them', async () => {
  const raw = '{"id":"id","requested_amount":1,"min_amount":0.1000000000000000001}'
  assert.deepEqual(await clientFor(raw).fetcher('/swaps/id'), { id: 'id', requested_amount: '1', min_amount: 0.1 })
  assert.deepEqual(await clientFor(raw).fetcher('/limits'), { id: 'id', requested_amount: 1, min_amount: '0.1000000000000000001' })
})
