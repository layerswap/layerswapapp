import assert from 'node:assert/strict'
import test, { after, afterEach, beforeEach } from 'node:test'
import React, { act, createElement } from 'react'
import { Formik, useFormikContext } from 'formik'
import { JSDOM } from 'jsdom'
import { loadSource } from './helpers/source.mjs'

const dom = new JSDOM('<!doctype html><html><body></body></html>')
const previous = Object.getOwnPropertyDescriptors(globalThis)
const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true }
for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
const { createRoot } = await import('react-dom/client')

const token = (symbol, source_rank) => ({ symbol, asset: symbol, status: 'active', source_rank })
const network = (name, source_rank, tokens) => ({ name, display_name: name, source_rank, tokens, deposit_methods: ['deposit_address'] })
const base = network('BASE', 1, [token('ETH', 1), token('USDC', 2)])
const tron = network('TRON', 2, [token('USDT', 1), token('USDC', 2)])
const walletOnly = { ...network('WALLET_ONLY', 0, [token('USDC', 0)]), deposit_methods: ['wallet'] }
const destination = network('ARBITRUM', 1, [token('USDC', 1)])
const withdrawals = (...pairs) => pairs.map(([name, symbol]) => ({ network: { name }, token: { symbol } }))

const manualSources = loadSource('helpers/manualSources.ts')
let exchange, initialSettings, formik, hook, root, container
const { default: useAutoSourceRoute } = loadSource('hooks/useAutoSourceRoute.ts', {
  react: React,
  formik: { useFormikContext },
  './useDepositAddressSources': { default: () => ({ data: sources, isLoading: false }) },
  './useExchangeNetworks': { default: () => exchange },
  './useFormRoutes': { filterRoutesByQuery: (routes, _direction, { from }) => routes.filter(route => route.name === from) },
  '@/context/settings': { useInitialSettings: () => initialSettings, useSettingsState: () => ({ sourceExchanges: [{ name: 'BINANCE' }] }) },
  '@/helpers/manualSources': manualSources,
})
const sources = { data: [walletOnly, base, tron] }
function Probe() { formik = useFormikContext(); hook = useAutoSourceRoute({ isSwapPage: true }); return null }
const render = values => act(async () => root.render(createElement(Formik, {
  initialValues: { from: base, fromAsset: base.tokens[1], to: destination, toAsset: destination.tokens[0], ...values }, onSubmit() {},
}, createElement(Probe))))
const selected = () => [formik.values.from?.name, formik.values.fromAsset?.symbol]
beforeEach(() => {
  exchange = { networks: undefined, isLoading: false, error: undefined }
  initialSettings = {}
  container = document.createElement('div'); document.body.append(container); root = createRoot(container)
})
afterEach(async () => { await act(() => root.unmount()); container.remove() })
after(() => {
  dom.window.close()
  for (const key of Object.keys(globals)) {
    if (previous[key]) Object.defineProperty(globalThis, key, previous[key]); else delete globalThis[key]
  }
})

test('without an exchange every deposit-address source is offered and the selection is kept', async () => {
  await render()
  assert.deepEqual(hook.sourceRoutes.map(route => route.name), ['BASE', 'TRON'])
  assert.deepEqual(selected(), ['BASE', 'USDC'])
  assert.equal(hook.replacedSource, undefined)
})

test('an exchange that cannot withdraw to the network moves it but keeps the token', async () => {
  exchange.networks = withdrawals(['TRON', 'USDT'], ['TRON', 'USDC'], ['BASE', 'ETH'])
  await render({ fromExchange: { name: 'BINANCE' } })
  assert.deepEqual(selected(), ['TRON', 'USDC'])
  assert.deepEqual([hook.replacedSource.network, hook.replacedSource.token], ['BASE', 'USDC'])
})

test('an exchange with no usable network clears the source instead of creating a swap outside the filter', async () => {
  exchange.networks = withdrawals(['WALLET_ONLY', 'USDC'])
  await render({ fromExchange: { name: 'BINANCE' } })
  assert.deepEqual(selected(), [undefined, undefined])
  assert.equal(hook.hasNoAllowedSource, true)
  assert.equal(hook.isAutoSourceUpdating, false)
})

test('a failed exchange lookup does not block the transfer', async () => {
  exchange.error = new Error('offline')
  await render({ fromExchange: { name: 'BINANCE' } })
  assert.deepEqual(selected(), ['BASE', 'USDC'])
})

test('a locked source is never replaced by another network, unless the lock names an exchange', async () => {
  initialSettings = { lockFrom: true, from: 'TRON' }
  await render()
  assert.deepEqual(hook.sourceRoutes.map(route => route.name), ['TRON'])
  initialSettings = { lockFrom: true, from: 'BINANCE' }
  await render()
  assert.deepEqual(hook.sourceRoutes.map(route => route.name), ['BASE', 'TRON'])
})
