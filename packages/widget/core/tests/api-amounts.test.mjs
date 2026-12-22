import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'
import { formatDecimalAmount } from '@layerswap/utils/common'
import { depositActionUnits } from '../dist/esm/helpers/depositActions.js'

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.endsWith('/AppSettings')) return {
      url: 'data:text/javascript,export default { LayerswapApiUri: "https://api.test", LayerswapApiKeys: { mainnet: "test" } }', shortCircuit: true,
    }
    if (specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/dist/esm/')) {
      return nextResolve(specifier + '.js', context)
    }
    return nextResolve(specifier, context)
  },
})
after(() => hooks.deregister())
const { default: Client } = await import('../dist/esm/lib/apiClients/layerSwapApiClient.js')

function clientFor(data, status = 200, ApiClient = Client) {
  const client = new ApiClient()
  client._authInterceptor.defaults.adapter = async config => ({ config, data, status, headers: {} })
  return client
}

test('without JSON source text the swap amount stays a number', async t => {
  const parse = JSON.parse
  t.mock.method(JSON, 'parse', (json, reviver) => parse(json, reviver && function (key, value) {
    return reviver.call(this, key, value)
  }))
  const client = clientFor('{"data":{"swap":{"requested_amount":0.040628320751147058,"id":"id"}}}')
  assert.deepEqual((await client.CreateSwapAsync({})).data.swap, { id: 'id', requested_amount: 0.040628320751147058 })
  assert.equal(await clientFor('invalid').fetcher('/swaps/id'), 'invalid')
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

test('excess precision is truncated to the token decimals for numeric and string responses', async () => {
  for (const amount of ['1.0000001', '"1.0000001"']) {
    const client = clientFor(`{"data":{"swap":{"id":"id","requested_amount":${amount},"source_token":{"decimals":6}}}}`)
    const { data } = await client.GetSwapAsync('id')
    assert.equal(formatDecimalAmount(data.swap.requested_amount, data.swap.source_token.decimals), '1')
  }
})

test('only base units authorize a transfer, including zero and large integers', async () => {
  const client = clientFor('{"data":[{"type":"transfer","amount":1.2},{"type":"transfer","amount":1.2,"amount_in_base_units":"0"},{"type":"transfer","amount":1.2,"amount_in_base_units":"40628320751147058"}]}')
  const { data } = await client.GetDepositActionsAsync('id')
  assert.deepEqual(data.map(depositActionUnits), [undefined, 0n, 40628320751147058n])
})

test('only swap endpoints change the parsed response', async () => {
  const raw = '{"id":"id","requested_amount":1,"min_amount":0.1000000000000000001}'
  assert.deepEqual(await clientFor(raw).fetcher('/swaps/id'), { id: 'id', requested_amount: '1', min_amount: 0.1 })
  for (const url of ['/quote', '/limits']) assert.deepEqual(await clientFor(raw).fetcher(url), JSON.parse(raw))
  assert.deepEqual(await clientFor(raw, 400).fetcher('/limits'), JSON.parse(raw))
  assert.equal(await clientFor('invalid').fetcher('/swaps/id'), 'invalid')
})
