import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { loadSource, routeTransforms, utils } from './helpers/source.mjs'

const require = createRequire(import.meta.url)

test('route resolution preserves provider instances and checks fee precision', () => {
  const registry = loadSource('lib/extendedRoutes/registry.ts', { './amounts': loadSource('lib/extendedRoutes/amounts.ts') })
  const real = { name: 'real', deposit_methods: ['wallet'], tokens: [{ symbol: 'USDC', status: 'active' }] }
  const valid = { real: { networkName: real.name, tokenSymbol: 'USDC' }, flatFee: '0.0000010', realDecimals: 6 }
  const invalid = { ...valid, flatFee: '0.0000009' }
  class Provider {
    enabledByDefault = true
    extendedNetworkNames = ['source']
    funding = 'wallet'
    mappings = { source: { valid, invalid, badMin: { ...valid, minAmount: '' } } }
  }
  const provider = new Provider()
  registry.setExtendedRouteProviders([provider])
  assert.equal(registry.getSourceProviders()[0], provider)
  assert.equal(provider.mappings.source.invalid, invalid)
  assert.equal(registry.getExtendedMapping('source', 'invalid'), undefined)
  assert.equal(registry.getExtendedMapping('source', 'badMin'), undefined)
  const mapping = registry.getExtendedMapping('source', 'valid')
  const limits = { min_amount: '0', max_amount: '1', min_amount_in_usd: 0, max_amount_in_usd: 1 }
  const { maxAmount } = routeTransforms.resolveRouteLimits(limits, 6, mapping)
  assert.equal(maxAmount, 1_000_001n)
  assert.equal(mapping.toRealAmount('1.000001'), '1')
  assert.equal(routeTransforms.resolveRouteLimits(limits, 5, mapping), undefined)

  registry.setExtendedRouteProviders([{ ...provider, resolveActiveMapping: () => invalid }])
  assert.equal(registry.getExtendedMapping('source', 'valid'), undefined)
})

test('Min forwards enough across different source and backend token precisions', () => {
  const registry = loadSource('lib/extendedRoutes/registry.ts', { './amounts': loadSource('lib/extendedRoutes/amounts.ts') })
  const limits = { min_amount: '0.999999999999999999', max_amount: '2', min_amount_in_usd: 1, max_amount_in_usd: 2 }
  for (const [sourceDecimals, realDecimals] of [[18, 6], [6, 18]]) {
    registry.setExtendedRouteProviders([{ mappings: { source: { USDC: { flatFee: '0.2', realDecimals } } } }])
    const mapping = registry.getExtendedMapping('source', 'USDC')
    const { minAmount } = routeTransforms.resolveRouteLimits(limits, sourceDecimals, mapping)
    const gross = utils.formatUnits(minAmount, sourceDecimals)
    assert.equal(gross, '1.2')
    assert.equal(mapping.toRealAmount(gross), '1')
  }
})

test('extended quotes preserve the backend fee when source and backend precisions differ', () => {
  for (const [decimals, realDecimals] of [[2, 6], [6, 2], [2, undefined]]) {
    const { quote } = routeTransforms.transformQuoteForExtendedRoute(
      { quote: { total_fee: 0.009999, total_fee_in_usd: 0.009999, blockchain_fee: 0.009999, avg_completion_time: '00:00:10' } },
      { flatFee: '0.10', realDecimals, extraCompletionSeconds: 0 },
      { name: 'source' },
      { symbol: 'USDC', decimals, price_in_usd: 1 },
      '10',
    )
    assert.equal(quote.total_fee, 0.109999)
    assert.equal(quote.blockchain_fee, 0.109999)
    assert.equal(quote.total_fee_in_usd, quote.total_fee)
  }
})

function harness() {
  const requests = []
  // Exercise the real handler, getLimits and URL builder. Only the HTTP boundary
  // and dependencies used by the unrelated quote hook are replaced.
  const fees = loadSource('hooks/useFee.tsx', {
    react: require('react'), swr: require('swr'), zustand: require('zustand'),
    '@/components/utils/numbers': {},
    '@/stores/slippageStore': {},
    '@/context/settings': {},
    '@/lib/extendedRoutes/registry': {},
    '@layerswap/widget-types': {},
    '@/lib/extendedRoutes/transforms': routeTransforms,
    '@/lib/extendedRoutes/amounts': {},
    '@/context/swapAccounts': {},
    '@/stores/gaslessPreferenceStore': {},
    '@/helpers/gasless': {},
    '@/helpers/swapFlow': {},
    '@/lib/address/Address': { Address: { isValid: () => true } },
    '@/lib/apiClients': {
      LayerswapApiClient: class {
        async fetcher(url) {
          const params = new URL(url, 'https://api.test').searchParams
          requests.push(params)
          return { data: params.get('use_gasless') === 'true'
            ? { min_amount: 10, max_amount: 100 }
            : { min_amount: 20, max_amount: 200 } }
        }
      },
    },
  })
  const { handleLimitsUpdate } = loadSource('components/Pages/Swap/Withdraw/QuoteUpdate.tsx', {
    react: require('react'),
    '@/helpers/swapFlow': loadSource('helpers/swapFlow.ts'),
    '@/hooks/useFee': fees,
    './Presentation/QuoteUpdatedView': { QuoteUpdated: () => null },
  })
  return { handleLimitsUpdate, requests, transformSwapDataToQuoteArgs: fees.transformSwapDataToQuoteArgs }
}

test('swap quote arguments preserve the exact requested amount and source decimals', () => {
  const { transformSwapDataToQuoteArgs } = harness()
  const swap = {
    source_network: { name: 'ETHEREUM_MAINNET' }, source_token: { symbol: 'ETH', decimals: 18 },
    destination_network: { name: 'BASE_MAINNET' }, destination_token: { symbol: 'ETH' },
    requested_amount: '0.040628320751147058',
  }
  const args = transformSwapDataToQuoteArgs(swap, false)
  assert.equal(args.amount, swap.requested_amount)
  assert.equal(args.sourceDecimals, 18)
})

const valuesFor = (amount, depositMethod = 'wallet') => ({
  amount,
  from: { name: 'BASE_MAINNET' },
  fromAsset: { symbol: 'USDC', decimals: 6 },
  to: { name: 'ARBITRUM_MAINNET' },
  toAsset: { symbol: 'USDC' },
  destination_address: 'destination',
  depositMethod,
})

for (const scenario of [
  { name: 'valid gasless amount below the standard minimum', useGasless: true, amount: '15', expected: '15' },
  { name: 'gasless minimum adjustment', useGasless: true, amount: '5', expected: '10' },
  { name: 'gasless maximum adjustment below the standard maximum', useGasless: true, amount: '150', expected: '100' },
  { name: 'standard minimum adjustment', useGasless: false, amount: '15', expected: '20' },
  { name: 'valid standard amount above the gasless maximum', useGasless: false, amount: '150', expected: '150' },
  { name: 'manual deposit minimum adjustment', useGasless: false, depositMethod: 'deposit_address', amount: '15', expected: '20' },
  { name: 'just below the minimum', useGasless: false, depositMethod: 'deposit_address', amount: '19.9999999', expected: '20' },
  { name: 'just above the maximum', useGasless: false, depositMethod: 'deposit_address', amount: '200.0000001', expected: '200' },
  { name: 'fewer decimals on the new network', useGasless: false, depositMethod: 'deposit_address', amount: '25.1234567', expected: '25.123456', precision: true },
  { name: 'exact maximum with trailing zeros', useGasless: false, depositMethod: 'deposit_address', amount: '200.0000000', expected: '200.0000000' },
]) {
  test(`limit recheck uses the requested execution mode for ${scenario.name}`, async () => {
    const { handleLimitsUpdate, requests } = harness()
    const swapValues = valuesFor(scenario.amount, scenario.depositMethod)
    const confirmations = []
    await handleLimitsUpdate({
      swapValues,
      useGasless: scenario.useGasless,
      getConfirmation: async options => { confirmations.push(options); return true },
    })

    assert.equal(requests.length, 1)
    assert.equal(requests[0].get('use_gasless'), String(scenario.useGasless))
    assert.equal(requests[0].get('use_frontend_swap'), 'true')
    assert.equal(requests[0].get('use_deposit_address'), String(swapValues.depositMethod === 'deposit_address'))
    assert.equal(swapValues.amount, scenario.expected)
    assert.equal(confirmations.length, Number(scenario.amount !== scenario.expected))
    if (confirmations.length) {
      assert.equal(confirmations[0].content.props.limit, scenario.expected)
      assert.equal(confirmations[0].content.props.isPrecisionAdjustment, !!scenario.precision)
    }
  })
}

test('cancelling a gasless limit adjustment preserves the requested amount', async () => {
  const { handleLimitsUpdate } = harness()
  const swapValues = valuesFor('150')
  await assert.rejects(handleLimitsUpdate({
    swapValues,
    useGasless: true,
    getConfirmation: async () => false,
  }), /User cancelled the operation/)
  assert.equal(swapValues.amount, '150')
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
