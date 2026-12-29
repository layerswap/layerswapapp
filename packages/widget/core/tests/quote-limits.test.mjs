import assert from 'node:assert/strict'
import test from 'node:test'
import { loadSource } from './helpers/source.mjs'

const valuesFor = (amount, depositMethod = 'wallet') => ({
  amount,
  from: { name: 'BASE_MAINNET' },
  fromAsset: { symbol: 'USDC' },
  to: { name: 'ARBITRUM_MAINNET' },
  toAsset: { symbol: 'USDC' },
  destination_address: 'destination',
  depositMethod,
})

for (const scenario of [
  { name: 'wallet', depositMethod: 'wallet' },
  { name: 'deposit address', depositMethod: 'deposit_address' },
  { name: 'exchange', depositMethod: 'deposit_address', fromExchange: { name: 'exchange' } },
  { name: 'extended', depositMethod: 'wallet', plan: { mapping: { real: { networkName: 'POLYGON_MAINNET', tokenSymbol: 'USDC' } } } },
]) {
  test(`route discovery requests frontend-swap support for ${scenario.name} routes without changing their deposit mode`, () => {
    const { resolveNetworkRoutesURL } = loadSource('helpers/routes.ts', {
      '@/lib/AppSettings': { default: { AvailableSourceNetworkTypes: { all: true } } },
      '@/lib/extendedRoutes/registry': { resolveExtendedRoutePlan: () => scenario.plan },
      '@/helpers/swapFlow': loadSource('helpers/swapFlow.ts'),
    })
    const values = { ...valuesFor('1', scenario.depositMethod), fromExchange: scenario.fromExchange }
    for (const direction of ['from', 'to']) {
      const params = new URL(resolveNetworkRoutesURL(direction, values), 'https://api.test').searchParams
      assert.equal(params.get('use_frontend_swap'), 'true')
      assert.equal(params.get('has_deposit_address'), scenario.depositMethod === 'deposit_address' ? 'true' : null)
      if (direction === 'to' && scenario.fromExchange) assert.equal(params.get('include_swaps'), 'false')
      if (direction === 'to' && scenario.plan) {
        assert.equal(params.get('source_network'), scenario.plan.mapping.real.networkName)
        assert.equal(params.get('include_swaps_via_deposit_address'), 'true')
      }
    }
  })
}

test('unfiltered route lists are downloaded only when settings lack them', () => {
  const { resolveNetworkRoutesURL } = loadSource('helpers/routes.ts', {
    '@/lib/AppSettings': { default: { AvailableSourceNetworkTypes: { all: true } } },
    '@/lib/extendedRoutes/registry': { resolveExtendedRoutePlan: () => undefined },
    '@/helpers/swapFlow': loadSource('helpers/swapFlow.ts'),
  })
  for (const direction of ['from', 'to']) {
    const routes = [{ name: 'BASE_MAINNET', tokens: [] }]
    const resolve = (values, sources = routes, destinations = routes) => resolveNetworkRoutesURL(direction, values, undefined, sources, destinations)
    assert.equal(resolve({}), null)
    assert.ok(direction === 'from' ? resolve({}, []) : resolve({}, routes, []))
    assert.ok(resolve({ depositMethod: 'deposit_address' }))
    assert.ok(resolve({ fromExchange: { name: 'exchange' } }))
    assert.ok(resolve(valuesFor('1', 'wallet')))
  }
})
