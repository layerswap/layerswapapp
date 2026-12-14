import assert from 'node:assert/strict'
import test, { after, afterEach, beforeEach } from 'node:test'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'
import { JSDOM } from 'jsdom'
import { act, createElement, StrictMode } from 'react'
import { loadSource } from './helpers/source.mjs'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://widget.example' })
const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true }
const previousGlobals = Object.getOwnPropertyDescriptors(globalThis)
for (const [key, value] of Object.entries(globals)) {
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
}

// Keep the real gas hook, balance subscriptions and SWR cache; replace the RPC boundary.
const mockUrl = `data:text/javascript,${encodeURIComponent(`
  export const requests = []
  export const resolverService = { getGasResolver: () => ({ getGas(args) {
    const request = Promise.withResolvers()
    requests.push({ ...request, args })
    return request.promise
  } }) }
`)}`
const hooks = registerHooks({ resolve(specifier, context, nextResolve) {
  const parent = context.parentURL ?? ''
  if (parent.includes('/dist/esm/') && specifier.endsWith('/resolvers/resolverService')) {
    return { url: mockUrl, shortCircuit: true }
  }
  if (specifier.startsWith('.') && !extname(specifier) && parent.includes('/dist/esm/')) return nextResolve(`${specifier}.js`, context)
  return nextResolve(specifier, context)
} })

const { requests } = await import(mockUrl)
const { createRoot } = await import('react-dom/client')
const { SWRConfig } = await import('swr')
const { default: useSWRGas } = await import('../dist/esm/lib/gases/useSWRGas.js')
const { getKey, useBalanceStore } = await import('../dist/esm/stores/balanceStore.js')
const token = { symbol: 'ETH', decimals: 18 }
const network = { name: 'ETHEREUM_MAINNET', token }
let root, container, props, swrConfig, gasResult

function Probe() {
  gasResult = useSWRGas(props.address, props.network, props.token, props.amount, props.wallet, props.options)
  return null
}
const render = () => act(() => root.render(createElement(StrictMode, null,
  createElement(SWRConfig, { value: swrConfig }, createElement(Probe)),
)))
const setBalance = (amount, { address = props.address, network = props.network, token = props.token } = {}) => act(() => {
  useBalanceStore.setState(state => ({
    balances: {
      ...state.balances,
      [getKey(address, network.name)]: {
        status: 'success',
        data: { balances: [
          { network: network.name, token: 'OTHER_TOKEN', amount: 99 },
          { network: network.name, token: token.symbol, amount },
        ] },
      },
    },
  }))
})
const settle = (request, gas) => act(async () => {
  request.resolve({ gas, token: request.args.network.token })
  await request.promise
})

beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  requests.length = 0
  useBalanceStore.setState({ balances: {} })
  props = { address: 'source', network, token, amount: undefined, wallet: { id: 'wallet', address: 'source' } }
  swrConfig = { provider: () => new Map(), dedupingInterval: 0, revalidateOnFocus: false, revalidateOnReconnect: false, shouldRetryOnError: false }
})
afterEach(async () => {
  await act(() => root.unmount())
  container.remove()
})
after(() => {
  hooks.deregister()
  dom.window.close()
  for (const key of Object.keys(globals)) {
    if (previousGlobals[key]) Object.defineProperty(globalThis, key, previousGlobals[key])
    else delete globalThis[key]
  }
})

for (const amount of [undefined, null]) {
  test(`an empty amount (${String(amount)}) estimates with the selected token balance`, async () => {
    props.amount = amount
    await setBalance(75n)
    await render()
    assert.equal(requests.length, 1)
    assert.equal(requests[0].args.amount, 75n)
    assert.equal(requests[0].args.wallet, props.wallet)
    assert.equal(props.amount, amount)
  })
}

test('an empty amount waits for the balance and re-estimates when it changes', async () => {
  await render()
  assert.equal(requests.length, 0)
  await setBalance(75n)
  assert.equal(requests.length, 1)
  assert.equal(requests[0].args.amount, 75n)
  await settle(requests[0], 1n)
  assert.equal(gasResult.gasData.gas, 1n)

  await setBalance(50n)
  assert.equal(requests.length, 2)
  assert.equal(requests[1].args.amount, 50n)
  assert.equal(gasResult.gasData, undefined)
})

test('the entered amount takes precedence and clearing it restores the balance fallback', async () => {
  props.amount = 25n
  await render()
  assert.equal(requests.length, 1)
  assert.equal(requests[0].args.amount, 25n)
  await settle(requests[0], 1n)
  await setBalance(75n)
  assert.equal(requests.length, 1)

  props.amount = undefined
  await render()
  assert.equal(requests.length, 2)
  assert.equal(requests[1].args.amount, 75n)
  assert.equal(gasResult.gasData, undefined)
})

test('the balance fallback stays scoped to the selected account, network and token', async () => {
  await setBalance(1n)
  props.token = { symbol: 'USDC', decimals: 6 }
  await render()
  assert.equal(requests.length, 0)
  await setBalance(50n)
  assert.equal(requests[0].args.amount, 50n)
  assert.equal(requests[0].args.token.symbol, 'USDC')
  await settle(requests[0], 1n)

  props.address = 'other-source'
  await render()
  assert.equal(requests.length, 1)
  assert.equal(gasResult.gasData, undefined)
  await setBalance(25n)
  assert.equal(requests[1].args.amount, 25n)
  assert.equal(requests[1].args.address, 'other-source')

  props.network = { ...network, name: 'BASE_MAINNET' }
  await render()
  assert.equal(requests.length, 2)
  await setBalance(10n)
  assert.equal(requests[2].args.amount, 10n)
  assert.equal(requests[2].args.network.name, 'BASE_MAINNET')
})

test('gas estimation does not send a missing, zero or negative amount', async () => {
  await render()
  for (const balance of [undefined, 0n, -1n]) {
    await setBalance(balance)
    assert.equal(requests.length, 0)
  }
  await setBalance(1n)
  assert.equal(requests.length, 1)
  await settle(requests[0], 1n)

  for (const amount of [0n, -1n]) {
    props.amount = amount
    await render()
    assert.equal(requests.length, 1)
    assert.equal(gasResult.gasData, undefined)
  }
})

test('disabled gas controls retain the last fee without requesting a new amount', async () => {
  props.amount = 25n
  await render()
  await settle(requests[0], 1n)
  props.options = { enabled: false }
  props.amount = 50n
  await render()
  assert.equal(requests.length, 1)
  assert.equal(gasResult.gasData.gas, 1n)
  props.options = { enabled: true }
  await render()
  assert.equal(requests.length, 2)
  assert.equal(requests[1].args.amount, 50n)
  assert.equal(gasResult.gasData, undefined)
})

test('exact transaction estimates are scoped to recipient, calldata and amount', async () => {
  props.amount = 25n
  await render()
  await settle(requests[0], 1n)
  props.options = { transaction: { recipientAddress: 'deposit', callData: '' } }
  await render()
  assert.equal(requests.length, 2)
  assert.equal(gasResult.gasData, undefined, 'A preliminary estimate must not stand in for the deposit action')
  assert.equal(requests[1].args.recipientAddress, 'deposit')
  assert.equal(requests[1].args.callData, '')
  await settle(requests[1], 2n)

  const { transaction } = props.options
  for (const change of [
    { options: { transaction: { ...transaction, recipientAddress: 'other-deposit' } } },
    { options: { transaction: { ...transaction, callData: '0x1234' } } },
    { amount: 26n },
  ]) {
    const count = requests.length
    Object.assign(props, change)
    await render()
    assert.equal(requests.length, count + 1)
    assert.equal(gasResult.gasData, undefined)
    await settle(requests[count], 3n)
  }
})

test('a preliminary fee check never treats the wallet balance as a signature amount', async () => {
  props.token = { symbol: 'USDC', decimals: 6, contract: '0xtoken' }
  props.options = { estimateWithoutAmount: true }
  await setBalance(75n)
  await render()
  assert.equal(requests.length, 1)
  assert.equal(requests[0].args.amount, undefined)
  await setBalance(0n)
  assert.equal(requests.length, 1)
})

test('the draft fee clears when a network has no estimate, the amount clears or the account disconnects', async () => {
  const { useQuoteGas } = loadSource('components/Pages/Swap/Form/FeeDetails/SwapQuote/DetailedEstimates.tsx', {
    './GasFeeView': {}, './DetailedEstimatesView': {}, '@layerswap/ui-kit/internal': {}, '../Slippage': {},
    '@/context/swapAccounts': { useSelectedAccount: () => props.address && props.wallet },
    '@/hooks/useWallet': { default: () => ({ wallets: [props.wallet] }) },
    '@/helpers/gasless': { isGaslessCapableRoute: () => false },
    '@/helpers/tokenHelper': { resolveTokenUsdPrice: () => 1000 },
    '@/lib/address/Address': {}, '@/lib/nft/useSWRNftBalance': {},
    '@/lib/gases/useSWRGas': { default: useSWRGas },
    '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore: () => false },
  })
  function Fee() {
    gasResult = useQuoteGas({ from: props.network, fromAsset: props.token, amount: props.amount }, undefined, true)
    return null
  }
  const renderFee = () => act(() => root.render(createElement(SWRConfig, { value: swrConfig }, createElement(Fee))))
  props.amount = '1'
  await renderFee()
  await settle(requests[0], 10n ** 15n)
  assert.equal(gasResult.gasFeeInUsd, 1)
  props.network = { name: 'BNB', token: { symbol: 'BNB', decimals: 18 } }
  await renderFee()
  await act(async () => { requests[1].resolve(undefined); await requests[1].promise })
  assert.equal(gasResult.isGasLoading, false)
  assert.equal(gasResult.gasData, undefined)
  assert.equal(gasResult.gasFeeInUsd, null)
  props.network = network
  await renderFee()
  assert.equal(gasResult.gasFeeInUsd, 1)
  props.amount = ''
  await renderFee()
  assert.equal(gasResult.gasData, undefined)
  props.amount = '1'
  await renderFee()
  assert.equal(gasResult.gasFeeInUsd, 1)
  props.address = undefined
  await renderFee()
  assert.equal(gasResult.gasData, undefined)
})

test('a zero-value deposit action still estimates its actual calldata', async () => {
  props.amount = 0n
  props.options = { transaction: { recipientAddress: 'deposit', callData: '0x1234' } }
  await render()
  assert.equal(requests.length, 1)
  assert.equal(requests[0].args.amount, 0n)
  assert.equal(requests[0].args.callData, '0x1234')
})
