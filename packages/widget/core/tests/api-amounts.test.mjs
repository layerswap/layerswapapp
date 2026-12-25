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

function clientFor(data) {
  const client = new Client()
  client._authInterceptor.defaults.adapter = async config => ({ config, data, status: 200, headers: {} })
  return client
}

test('redirects and repeated swaps use plain decimal text for tiny JSON amounts', async () => {
  const client = clientFor('{"data":{"swap":{"id":"id","requested_amount":1e-18,"source_token":{"decimals":18}}}}')
  const { data } = await client.GetSwapAsync('id')
  assert.equal(formatDecimalAmount(data.swap.requested_amount, data.swap.source_token.decimals), '0.000000000000000001')
})

test('display amounts stay separate from the wallet value even when both round to the same number', async () => {
  const client = clientFor('{"data":{"swap":{"id":"id","requested_amount":1,"source_token":{"decimals":18}},"deposit_actions":[{"type":"transfer","amount_in_base_units":"1000000000000000001"}]}}')
  const { data } = await client.GetSwapAsync('id')
  assert.equal(data.swap.requested_amount, 1)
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
