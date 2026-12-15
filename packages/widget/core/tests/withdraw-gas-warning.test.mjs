import { widgetTelemetry } from '../dist/esm/lib/widgetTelemetry.js'
import { createPortal } from 'react-dom'
import assert from 'node:assert/strict'
import test, { after, afterEach, beforeEach } from 'node:test'
import { registerHooks } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { JSDOM } from 'jsdom'
import { act, createElement, StrictMode } from 'react'
import { gasUnits, loadSource, units } from './helpers/source.mjs'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://widget.example' })
const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true }
const previousGlobals = Object.getOwnPropertyDescriptors(globalThis)
for (const [key, value] of Object.entries(globals)) {
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
}

// Keep the real Withdraw, WalletTransferButton, gas predicate and lifecycle
// effects; replace their contexts, presentation and the wallet execution seam.
const mockUrl = `data:text/javascript,${encodeURIComponent(`
  import { createElement } from ${JSON.stringify(import.meta.resolve('react'))}
  import { balanceUnits, units } from ${JSON.stringify(import.meta.resolve('./helpers/source.mjs'))}
  export const state = {}
  const decimalsOf = token => token === state.swap.source_token.symbol ? state.swap.source_token.decimals : 18
  const limit = (value, rounding) => units(value, state.swap.source_token.decimals, rounding)
  export const useSwapDataState = () => ({ swapBasicData: state.swap, amountPresetLocked: state.locked, swapId: state.swapId, swapDetails: state.swapDetails, inputTransactionStatus: state.inputTransactionStatus, depositActionsResponse: state.actions, quoteIsLoading: state.quoteLoading })
  export const useSwapDataUpdate = () => ({ setSubmitedFormValues(values) { state.submitted = values }, startFreshSwapAttempt() { state.freshAttempts++ }, canAdjustAmount: () => !state.locked })
  export const useSettingsState = () => ({ networks: [state.swap.source_network], sourceRoutes: [{ ...state.swap.source_network, tokens: [state.swap.source_token] }], destinationRoutes: [{ ...state.swap.destination_network, tokens: [state.swap.destination_token] }] })
  export const useSelectedAccount = () => ({ id: state.walletId, address: state.walletAddress ?? 'source' })
  export const useBalance = () => ({ balances: balanceUnits(state.balances, decimalsOf), mutate() {}, isLoading: false })
  export const useOptionalCallbacks = () => ({})
  export const useCallbacks = () => ({ onSwapLifecycle: event => state.events.push(event) })
  export const useQuoteData = () => ({ minAllowedAmount: limit(state.minAllowedAmount, 'up'), maxAllowedAmount: limit(state.maxAllowedAmount) })
  export const transformSwapDataToQuoteArgs = () => ({})
  export const useSelectedSourceWallet = () => state.alternateGasFees === undefined ? undefined : { metadata: { capabilities: {
    [(state.walletAddress ?? 'source').toLowerCase()]: { 0: { atomic: 'unsupported', alternateGasFees: state.alternateGasFees } },
  } } }
  const passthrough = ({ children }) => children
  export const WalletActionTransition = passthrough
  export const Widget = { Content: passthrough, Footer: passthrough }
  export const AnimatePresence = passthrough
  export const motion = { div: passthrough }
  export default () => null
  export const SwapQuoteDetails = () => null
  export const ErrorDisplay = ({ title, message, action, footer }) => createElement('div', null, title, message, action, footer)
  export const AdjustAmountButton = ({ onEditAmount, isLoading }) => createElement('button', { onClick: onEditAmount, disabled: isLoading }, 'Adjust amount')
  export const RefreshBalanceButton = () => createElement('button', null, 'Refresh balance')
  export const WalletTransferAction = () => createElement('button', null, 'Send transaction')
`)}`
const gasUrl = `data:text/javascript,${encodeURIComponent(`
  import { state } from ${JSON.stringify(mockUrl)}
  import { gasUnits } from ${JSON.stringify(import.meta.resolve('./helpers/source.mjs'))}
  export default (...args) => {
    state.gasRequests.push(args)
    return { gasData: args[5]?.enabled === false ? undefined : gasUnits(state.gasData), isGasLoading: state.gasLoading }
  }
`)}`
const walletUrl = `data:text/javascript,${encodeURIComponent(`
  import { state } from ${JSON.stringify(mockUrl)}
  export default () => ({ wallets: state.wallets })
`)}`
const mocked = [
  '/context/swap', '/Summary', '/components/Widget/Index', '/SwapQuoteDetails',
  '/lib/balances/useBalance', '/context/settings', '/context/swapAccounts',
  '/validationError/ErrorDisplay', '/hooks/useFee', '/components/Icons/InfoIcon',
  '/validationError/RefreshBalanceButton', '/validationError/AdjustAmountButton',
  '/Presentation/WalletActionTransition', '/hooks/useSelectedSourceWallet',
]
const hooks = registerHooks({ resolve(specifier, context, nextResolve) {
  const parent = context.parentURL ?? ''
  if (parent.endsWith('/hooks/useIsGaslessActive.js')) {
    if (specifier.endsWith('/context/swapAccounts')) return { url: mockUrl, shortCircuit: true }
    if (specifier === './useWallet') return { url: walletUrl, shortCircuit: true }
  }
    if (context.parentURL?.endsWith('/helpers/swapProgress.js') && specifier.endsWith('/lib/apiClients/layerSwapApiClient')) {
      return { url: 'data:text/javascript,export const TransactionType = { Input: "input" }; export const BackendTransactionStatus = { Failed: "failed" };', shortCircuit: true }
    }
  if (['/TransferBlock.js', '/useHasSubmittedTransfer.js'].some(path => parent.endsWith(path)) && specifier.endsWith('/context/swap')) return { url: mockUrl, shortCircuit: true }
  if (parent.endsWith('/Withdraw/Withdraw.js') && (specifier === 'framer-motion' || mocked.some(path => specifier.endsWith(path)))) {
    return { url: mockUrl, shortCircuit: true }
  }
  if (parent.endsWith('/Withdraw/WalletTransferButton.js') && specifier === './Wallet') return { url: mockUrl, shortCircuit: true }
  if (parent.includes('/dist/esm/') && specifier.endsWith('/useSWRGas')) return { url: gasUrl, shortCircuit: true }
  if ((parent.includes('/dist/esm/hooks/') || parent.endsWith('/TransferBlock.js')) && specifier.endsWith('/context/callbackProvider')) return { url: mockUrl, shortCircuit: true }
  if (specifier.startsWith('.') && !extname(specifier) && parent.includes('/dist/esm/')) {
    const file = new URL(`${specifier}.js`, context.parentURL)
    return nextResolve(existsSync(file) ? `${specifier}.js` : `${specifier}/index.js`, context)
  }
  return nextResolve(specifier, context)
} })

const { state } = await import(mockUrl)
const { createRoot } = await import('react-dom/client')
const { default: Withdraw, useWithdrawBalance } = await import('../dist/esm/components/Pages/Swap/Withdraw/Withdraw.js')
const { useSwapTransactionStore } = await import('../dist/esm/stores/swapTransactionStore.js')
const { useExtendedRoutesStore } = await import('../dist/esm/stores/extendedRoutesStore.js')
const { useGaslessPreferenceStore } = await import('../dist/esm/stores/gaslessPreferenceStore.js')
const token = { symbol: 'ETH', precision: 6, decimals: 18 }
const network = { name: 'ETHEREUM_MAINNET', type: 'evm', token }
let root, container
beforeEach(() => {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  useSwapTransactionStore.setState({ swapTransactions: {}, pendingSubmissions: {} })
  useExtendedRoutesStore.setState({ records: {} })
  useGaslessPreferenceStore.getState().resetGaslessPreference()
  Object.assign(state, {
    swapId: undefined, swapDetails: undefined, inputTransactionStatus: undefined,
    walletId: undefined, wallets: [], alternateGasFees: undefined,
    actions: undefined, gasRequests: [], events: [], walletAddress: undefined, locked: false, freshAttempts: 0, submitted: undefined, formValues: undefined, quoteLoading: false,
    swap: { source_network: network, source_token: token, destination_network: { name: 'BASE_MAINNET' }, destination_token: token, requested_amount: '0.95', use_deposit_address: false },
    balances: [{ network: network.name, token: token.symbol, amount: 1, isNativeCurrency: true }],
    gasData: { gas: 0.1, token }, gasLoading: false,
    minAllowedAmount: 0.001, maxAllowedAmount: 10,
  })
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
const createWithdrawal = () => createElement(Withdraw, {
  type: 'widget',
  onAdjustAmount(updates) {
    state.formValues = { ...state.formValues, ...updates }
    state.submitted = state.formValues
  },
})
const render = () => act(() => root.render(createElement(StrictMode, null, createWithdrawal())))
const blocks = () => state.events.filter(event => event.step === 'transfer_blocked')
const sendButton = () => [...container.querySelectorAll('button')].find(button => button.textContent === 'Send transaction')

test('a gas warning leaves Send available without reporting a blocked transfer', async () => {
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])
  assert.deepEqual(state.events.map(event => event.step), ['awaiting_wallet_action'])

  state.gasData = undefined
  await render()
  state.gasData = { gas: 0.1, token }
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])
})

test('a native reserve triggers a gas warning when the amount and fee are covered', async () => {
  state.gasData = { gas: 0.01, token }
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas/)

  state.gasData.reserve = 0.1
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])

  state.gasData.reserve = 0
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas/)
})

test('a balance that exactly covers the amount, buffered fee and reserve has no gas warning', async () => {
  state.swap.requested_amount = '0.7475'
  state.gasData = { gas: 0.125, reserve: 0.125, token }
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas/)

  state.swap.requested_amount = '0.747501'
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
})

test('Adjust amount uses the maximum fee and retains the required native balance across updates', async () => {
  state.balances[0].amount = 20
  state.swap.requested_amount = '19'
  state.gasData = { gas: 0.01, maxFee: 0.02, reserve: 10, token }
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
  const adjust = () => [...container.querySelectorAll('button')].find(button => button.textContent === 'Adjust amount')
  await act(() => adjust().click())
  assert.ok(Math.abs(Number(state.formValues.amount) - 9.9796) < 1e-6)
  assert.equal(state.submitted.amount, state.formValues.amount)
  assert.equal(state.freshAttempts, 1)

  state.gasData = { ...state.gasData, maxFee: 0.04, reserve: 11 }
  await render()
  await act(() => adjust().click())
  assert.ok(Math.abs(Number(state.formValues.amount) - 8.9592) < 1e-6)
  assert.equal(state.freshAttempts, 2)
})

test('the gas warning uses the maximum fee when the expected fee is affordable', async () => {
  state.swap.requested_amount = '0.74'
  state.gasData = { gas: 0.01, maxFee: 0.125, reserve: 0.125, token }
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas/)

  state.gasData.maxFee = 0.25
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])
})

test('a balance covering the fee but missing its safety buffer offers Adjust amount', async () => {
  state.swap.requested_amount = '0.855'
  state.gasData = { gas: 0.01, maxFee: 0.125, reserve: 0.02, token }
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
  const adjust = [...container.querySelectorAll('button')].find(button => button.textContent === 'Adjust amount')
  await act(() => adjust.click())
  assert.ok(Math.abs(Number(state.formValues.amount) - 0.8525) < 1e-6)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])
})

test('a created swap checks the exact action value even when the displayed amount disagrees', async () => {
  state.swapId = 'confirmed'
  state.swap.requested_amount = '2'
  state.swap.source_token = { ...token, asset: 'ETH' }
  state.actions = [{ type: 'transfer', to_address: 'recipient', amount: 2, amount_in_base_units: '1000000000000000000' }]
  state.gasData = undefined
  await render()
  assert.ok(sendButton())
  state.swap.requested_amount = '0.1'
  state.actions[0].amount_in_base_units = '1000000000000000001'
  await render()
  assert.equal(sendButton(), undefined)
  assert.equal(state.gasRequests.at(-1)[3], 1000000000000000001n)
  assert.match(container.textContent, /1\.000000000000000001/)
})

test('a created swap awaits the action instead of estimating gas or blocking on the display amount', async () => {
  state.swapId = 'confirmed'
  state.swap.requested_amount = '2'
  await render()
  assert.ok(sendButton())
  assert.equal(state.gasRequests.at(-1)[3], undefined)
  assert.equal(state.gasRequests.at(-1)[5].enabled, false)
})

for (const [providerId, symbol] of [['hyperliquid', 'USDC'], ['polymarket', 'pUSD']]) {
  test(`restored ${providerId} checks the persisted gross debit independently of the display and backend amounts`, async () => {
    state.swapId = 'restored'
    const source = { name: providerId, type: providerId }
    state.swap.source_network = source
    state.swap.source_token = { symbol, asset: symbol, decimals: 6 }
    state.swap.requested_amount = '1'
    state.actions = [{ type: 'transfer', network: { name: 'intermediate' }, to_address: 'recipient', amount_in_base_units: '9800000' }]
    state.balances = [{ network: source.name, token: symbol, amount: '9.9' }]
    useExtendedRoutesStore.getState().setRecord(state.swapId, {
      providerId, extendedNetwork: source.name, extendedToken: symbol, sourceAmount: '10.000001',
    })
    await render()
    assert.match(container.textContent, /Insufficient balance/)
    assert.match(container.textContent, /10\.000001/)
    assert.equal(sendButton(), undefined)
    assert.equal(state.gasRequests.at(-1)[3], 10_000_001n)
    assert.equal(state.gasRequests.at(-1)[5].transaction, undefined)

    state.balances[0].amount = '10.000001'
    state.swap.requested_amount = '20'
    await render()
    assert.ok(sendButton())
    assert.equal(state.gasRequests.at(-1)[3], 10_000_001n)
  })
}

test('the fee panel receives the action estimate and clears it while waiting for refreshed units', async () => {
  let estimate
  function Review() {
    estimate = useWithdrawBalance().gasEstimate
    return null
  }
  state.swapId = 'confirmed'
  state.swap.requested_amount = '1'
  state.actions = [{ type: 'transfer', to_address: 'recipient', call_data: '0x1234', amount_in_base_units: '1000000000000000001' }]
  await act(() => root.render(createElement(Review)))
  const request = state.gasRequests.at(-1)
  assert.equal(request[3], 1000000000000000001n)
  assert.deepEqual(request[5].transaction, { recipientAddress: 'recipient', callData: '0x1234' })
  assert.deepEqual(estimate.gasData, gasUnits(state.gasData))
  assert.equal(estimate.isPreliminary, false)
  state.actions = []
  await act(() => root.render(createElement(Review)))
  assert.equal(state.gasRequests.at(-1)[5].enabled, false)
  assert.equal(estimate.gasData, undefined)
})

test('the warning and adjustment request the current deposit action payload', async () => {
  state.actions = [{ type: 'transfer', to_address: 'recipient', amount: 0.95, amount_in_base_units: '950000000000000001', call_data: '0x1234', network, token }]
  await render()
  assert.ok(state.gasRequests.length > 0)
  for (const args of state.gasRequests) {
    assert.equal(args[3], 950000000000000001n)
    assert.deepEqual(args[5].transaction, { recipientAddress: 'recipient', callData: '0x1234' })
  }
})

test('deposit actions for another source account cannot replace the draft gas estimate', async () => {
  state.actions = [{ type: 'transfer', from_address: 'other-source', to_address: 'recipient', amount_in_base_units: '500000000000000000', call_data: '0x1234', network, token }]
  await render()
  for (const args of state.gasRequests) {
    assert.equal(args[3], units(state.swap.requested_amount))
    assert.equal(args[5].transaction, undefined)
  }
})

test('a native reserve is required even when the gas fee is zero', async () => {
  state.gasData = { gas: 0, reserve: 0.1, token }
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])
})

test('the route maximum cutoff includes the native reserve', async () => {
  state.swap.requested_amount = '0.9'
  state.maxAllowedAmount = 0.9
  state.gasData = { gas: 0.01, reserve: 0.2, token }
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])
})

test('insufficient balance still replaces Send and reports a real block once', async () => {
  state.balances[0].amount = 0.5
  await render()
  await render()
  assert.equal(sendButton(), undefined)
  assert.match(container.textContent, /Insufficient balance/)
  assert.deepEqual(blocks().map(event => event.reasonCode), ['insufficient_balance'])
  const awaiting = state.events.find(event => event.step === 'awaiting_wallet_action')
  for (const key of ['sourceWalletAddress', 'walletBalance', 'walletBalanceNetwork', 'walletBalanceToken', 'walletBalanceTimestamp']) {
    assert.equal(key in awaiting, false, `awaiting callback must not expose ${key}`)
  }
  assert.equal(blocks()[0].sourceWalletAddress, 'source')
  assert.equal(blocks()[0].walletBalance, 0.5)
  assert.equal(blocks()[0].walletBalanceToken, token.symbol)
  assert.equal(blocks()[0].walletBalanceNetwork, network.name)

  state.balances[0].amount = 1
  await render()
  assert.equal(sendButton().disabled, false)
  assert.match(container.textContent, /Insufficient balance for gas/)
  assert.equal(blocks().length, 1)
})

test('sending the exact token balance is funded, and one base unit more is not', async () => {
  const dai = { symbol: 'DAI', decimals: 18, contract: '0xdai' }
  state.swap = { ...state.swap, source_token: dai, requested_amount: '40.628320751147058123' }
  state.balances = [{ network: network.name, token: 'DAI', amount: '40.628320751147058123' }]
  state.gasData = undefined
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance/)
  state.swap = { ...state.swap, requested_amount: '40.628320751147058124' }
  await render()
  assert.match(container.textContent, /Insufficient balance/)
})

test('deposit-address swaps do not report wallet balance or gas blocks', async () => {
  state.swap.use_deposit_address = true
  state.balances[0].amount = 0.5
  await render()
  assert.deepEqual(state.events, [])
  assert.doesNotMatch(container.textContent, /Insufficient balance/)
})

const adjustButton = () => [...container.querySelectorAll('button')].find(button => button.textContent === 'Adjust amount')
test('Adjust amount explicitly starts a fresh draft with Max enabled', async () => {
  await render()
  await act(() => adjustButton().click())
  assert.equal(state.freshAttempts, 1)
  assert.equal(state.submitted.amountMode, 'max')
  assert.equal(state.submitted.amount, '0.898')
  assert.equal(state.formValues.amount, state.submitted.amount)
})
test('Adjust amount cannot abandon an executing swap', async () => {
  state.locked = true
  await render()
  assert.equal(!!adjustButton(), false, 'Adjust amount must be hidden')
  assert.equal(state.freshAttempts, 0)
})

test('Adjust amount rechecks execution safety if the swap locks after render', async t => {
  t.after(widgetTelemetry.mount(widgetTelemetry.createFlow({ source_network: network.name })))
  widgetTelemetry.recordAmountInput('manual')
  await render()
  const button = adjustButton()
  assert.ok(button)
  state.locked = true
  await act(() => button.click())
  assert.equal(state.freshAttempts, 0)
  assert.equal(state.submitted, undefined)
  assert.equal(widgetTelemetry.amountInputMethod({ step: 'form_submitted' }), 'manual')
})

function setTokenBalance(amount) {
  const usdt = { symbol: 'USDT', asset: 'USDT', precision: 6, decimals: 6 }
  state.swap.source_token = usdt
  state.swap.requested_amount = '0.2'
  state.balances = [{ network: network.name, token: usdt.symbol, amount, isNativeCurrency: false }]
}

test('zero USDT balance shows Refresh without an ineffective Adjust amount action', async () => {
  setTokenBalance(0)
  await render()
  assert.match(container.textContent, /Insufficient balance/)
  assert.match(container.textContent, /Refresh balance/)
  assert.equal(!!adjustButton(), false, 'Adjust amount must be hidden')
  assert.equal(state.freshAttempts, 0)
})

for (const [name, configure] of [
  ['zero native balance', () => { state.balances[0].amount = 0 }],
  ['balance exhausted by fees', () => { state.balances[0].amount = 0.2; state.gasData.gas = 0.2 }],
  ['spendable balance below minimum', () => { state.balances[0].amount = 0.5; state.gasData.gas = 0.49 }],
  ['missing native fee estimate', () => { state.balances[0].amount = 0.5; state.gasData = undefined }],
  ['missing minimum', () => { state.balances[0].amount = 0.5; state.minAllowedAmount = undefined }],
  ['missing maximum', () => { state.balances[0].amount = 0.5; state.maxAllowedAmount = undefined }],
  ['token balance below minimum', () => { setTokenBalance(0.0005) }],
  ['token amount rounded down below minimum', () => { setTokenBalance(0.0010009); state.minAllowedAmount = 0.0010005 }],
  ['token dust that truncates to zero', () => { setTokenBalance(0.0000009); state.minAllowedAmount = 0 }],
]) {
  test(`${name} hides Adjust amount and preserves Refresh`, async () => {
    configure()
    await render()
    assert.match(container.textContent, /Insufficient balance/)
    assert.match(container.textContent, /Refresh balance/)
    assert.equal(!!adjustButton(), false, 'Adjust amount must be hidden')
  })
}

test('a gas warning without a viable replacement has no Adjust amount action', async () => {
  state.gasData.gas = 2
  await render()
  assert.match(container.textContent, /Insufficient balance for gas/)
  assert.equal(sendButton().disabled, false)
  assert.equal(!!adjustButton(), false, 'Adjust amount must be hidden')
})

test('Adjust amount appears after funds return, uses a valid boundary amount, and hides again on depletion', async () => {
  setTokenBalance(0)
  state.gasData = undefined // A token transfer does not reserve gas from its token balance.
  await render()
  assert.equal(!!adjustButton(), false, 'Adjust amount must be hidden')
  state.balances[0].amount = state.minAllowedAmount
  await render()
  assert.equal(adjustButton().disabled, false)
  await act(() => adjustButton().click())
  assert.equal(state.submitted.amount, '0.001')
  assert.equal(state.submitted.amountMode, 'max')
  assert.equal(state.formValues.amount, '0.001')
  assert.equal(state.freshAttempts, 1)
  state.balances[0].amount = 0
  await render()
  assert.equal(!!adjustButton(), false, 'Adjust amount must be hidden')
  assert.match(container.textContent, /Refresh balance/)
})

test('an execution lock hides Adjust amount but keeps Refresh available for insufficient balance', async () => {
  setTokenBalance(0.1)
  state.locked = true
  await render()
  assert.equal(!!adjustButton(), false, 'Adjust amount must be hidden')
  assert.match(container.textContent, /Refresh balance/)
  state.locked = false
  await render()
  assert.equal(adjustButton().disabled, false)
})

test('temporary quote loading retains a viable Adjust amount action in its loading state', async () => {
  state.quoteLoading = true
  await render()
  assert.equal(adjustButton().disabled, true)
  state.quoteLoading = false
  await render()
  assert.equal(adjustButton().disabled, false)
})

test('portaled Adjust amount records Max after its guard without changing the adjustment', async () => {
  const unmount = widgetTelemetry.mount(widgetTelemetry.createFlow({ source_network: network.name, source_token: token.symbol }))
  const portal = document.createElement('div'); document.body.append(portal)
  try {
    widgetTelemetry.recordAmountInput('manual')
    await act(() => root.render(createElement(StrictMode, null, createPortal(createWithdrawal(), portal))))
    const button = [...portal.querySelectorAll('button')].find(button => button.textContent === 'Adjust amount')
    assert.ok(button)
    assert.equal(button.closest('[data-ls-form]'), null)
    assert.equal(widgetTelemetry.amountInputMethod({ step: 'form_submitted' }), 'manual')
    await act(() => button.click())
    assert.equal(widgetTelemetry.amountInputMethod({ step: 'form_submitted' }), 'max')
    assert.equal(state.freshAttempts, 1)
    assert.equal(state.submitted.amountMode, 'max')
    assert.equal(state.submitted.amount, '0.898')
  } finally { unmount(); portal.remove() }
})

test('an insufficient-balance warning after wallet switching records the selected wallet balance', async () => {
  await render()
  assert.deepEqual(blocks(), [])
  state.walletAddress = 'wallet-B'
  state.balances = [{ ...state.balances[0], amount: 0.25, request_time: 'wallet-B-read' }]
  await render()
  assert.equal(blocks().length, 1)
  assert.equal(blocks()[0].sourceWalletAddress, 'wallet-B')
  assert.equal(blocks()[0].walletBalance, 0.25)
  assert.equal(blocks()[0].walletBalanceToken, token.symbol)
  assert.equal(blocks()[0].walletBalanceNetwork, network.name)
  assert.equal(blocks()[0].walletBalanceTimestamp, 'wallet-B-read')
})

for (const receipt of [
  { hash: '0xsubmitted', kind: 'wallet-transfer' },
  { kind: 'wallet-transfer', providerSubmissionAccepted: true },
  { kind: 'atomic-batch', providerSubmissionAccepted: true },
  { kind: 'atomic-batch', hash: '0xbatch' },
]) {
  test(`spent balance after ${JSON.stringify(receipt)} leaves status controls mounted without a block`, async () => {
    state.swapId = 'submitted-swap'
    await render()
    useSwapTransactionStore.setState({ swapTransactions: { [state.swapId]: receipt } })
    state.balances = [{ ...state.balances[0], amount: 0.0000334586 }]
    await render()
    assert.ok(sendButton(), 'funding warnings must not replace the execution controls')
    assert.doesNotMatch(container.textContent, /Refresh balance|Insufficient balance/)
    assert.deepEqual(blocks(), [])
  })
}

test('recording a hash and clearing submission-pending never reopens the funding block', async () => {
  state.swapId = 'submitted-swap'
  useSwapTransactionStore.setState({ pendingSubmissions: { [state.swapId]: true } })
  await render()
  await act(() => useSwapTransactionStore.getState().setSwapTransaction(state.swapId, '0xhash', 'wallet-transfer'))
  state.balances = [{ ...state.balances[0], amount: 0.0000334586 }]
  await render()
  assert.ok(sendButton())
  assert.deepEqual(blocks(), [])
})

test('backend input evidence suppresses a spent-balance warning without a local receipt', async () => {
  state.swapDetails = { id: 'restored-swap', transactions: [{ type: 'input', status: 'pending', transaction_hash: '0xinput' }] }
  state.balances = [{ ...state.balances[0], amount: 0.0000334586 }]
  await render()
  assert.ok(sendButton())
  assert.deepEqual(blocks(), [])
})

test('a definitively failed hash restores the actual funding block', async () => {
  state.swapId = 'failed-swap'
  state.actions = [{ type: 'transfer', to_address: 'recipient', amount_in_base_units: '950000000000000000' }]
  useSwapTransactionStore.setState({ swapTransactions: { [state.swapId]: { kind: 'wallet-transfer', hash: '0xfailed' } } })
  state.inputTransactionStatus = { hash: '0xfailed', status: 'failed' }
  state.balances = [{ ...state.balances[0], amount: 0.1 }]
  await render()
  assert.equal(sendButton(), undefined)
  assert.match(container.textContent, /Refresh balance/)
  assert.deepEqual(blocks().map(event => event.reasonCode), ['insufficient_balance'])
})


test('withdrawal consumes the live Max fee without another estimate or adjustment', async () => {
  state.swap.amountMode = 'max'
  state.swap.amountPresetSource = JSON.stringify([network.name, token.symbol, null, 'source'])
  state.swap.amountPresetBalance = units(1)
  state.swap.requested_amount = '0.898'
  state.swap.amountPresetGas = gasUnits({ gas: 0.1, token })
  state.gasData = { gas: 0.2, token }
  await render()
  assert.equal(state.freshAttempts, 0)
  assert.equal(state.submitted, undefined)
  assert.equal(container.textContent.includes('Insufficient balance for gas'), false)
  assert.ok(state.gasRequests.every(args => args[5]?.enabled === false), 'live Max must own its fee requests')
})

for (const frozen of ['manual', 'wallet execution', 'created swap', 'submitted']) {
  test(`${frozen} never changes its amount automatically after a fee increase`, async () => {
    state.swap.amountMode = frozen === 'manual' ? 'manual' : 'max'
    state.swap.amountPresetBalance = units(1)
    if (frozen === 'wallet execution') state.locked = true
    if (frozen === 'created swap') state.swapId = 'existing'
    if (frozen === 'submitted') {
      state.swapId = 'submitted'
      useSwapTransactionStore.setState({ swapTransactions: { submitted: { hash: '0xtest' } } })
    }
    await render()
    assert.equal(state.freshAttempts, 0)
    assert.equal(state.submitted, undefined)
    assert.equal(state.swap.requested_amount, '0.95')
  })
}

test('Max retains a real gas warning when no valid reduced amount meets the minimum', async () => {
  state.swap.amountMode = 'max'
  state.swap.amountPresetBalance = units(1)
  state.minAllowedAmount = 0.94
  await render()
  assert.equal(state.freshAttempts, 0)
  assert.equal(container.textContent.includes('Insufficient balance for gas'), true)
})

for (const symbol of ['BNB', 'ETH']) {
  test(`token sends warn about missing ${symbol} independently of token amount or route limits`, async () => {
    const native = { ...token, symbol }
    state.swap.source_network = { ...network, token: native }
    state.swap.source_token = { symbol: 'USDT', decimals: 18, contract: '0xtoken' }
    state.gasData = { gas: 0.00001, maxFee: 0.00006, token: native }
    state.balances = [
      { network: network.name, token: 'USDT', amount: 100, isNativeCurrency: false },
      { network: network.name, token: symbol, amount: 0, isNativeCurrency: true },
    ]
    state.minAllowedAmount = undefined
    state.maxAllowedAmount = undefined
    for (const amount of ['3', '1', '0.2']) {
      state.swap.requested_amount = amount
      await render()
      assert.ok(container.textContent.includes(`Required maximum gas fee: 0.00006 ${symbol}`))
      assert.ok(container.textContent.includes(`Available native balance: 0 ${symbol}`))
      assert.match(container.textContent, /reducing the token amount will not fund gas/)
      assert.match(container.textContent, /Refresh balance/)
      assert.equal(!!adjustButton(), false)
      assert.equal(sendButton().disabled, false)
    }
    state.balances[1].amount = 0.00006
    await render()
    assert.doesNotMatch(container.textContent, /Insufficient balance for gas/)
  })
}

test('a token gas warning follows the fee token returned by the gas provider for the selected wallet', async () => {
  const usdc = { symbol: 'USDC', decimals: 6, contract: '0xtoken' }
  state.swap.source_token = usdc
  state.alternateGasFees = true
  state.gasData = { gas: 0.00001, maxFee: 0.00006, token }
  state.balances = [
    { network: network.name, token: 'USDC', amount: 100, isNativeCurrency: false },
    { network: network.name, token: token.symbol, amount: 0, isNativeCurrency: true },
  ]
  await render()
  assert.match(container.textContent, /Required maximum gas fee: 0.00006 ETH/)
  const enabledRequests = state.gasRequests.filter(args => args[5]?.enabled !== false)
  assert.ok(enabledRequests.length > 0 && enabledRequests.every(args => args[4]?.metadata?.capabilities), 'the selected wallet reaches the gas provider')

  // The provider priced the fee in USDC: the wallet pays it from the token balance.
  state.gasData = { gas: 0.03, maxFee: 0.18, token: usdc }
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas/)
  assert.equal(sendButton().disabled, false)

  state.gasData = { gas: 0.0001, maxFee: 0.0002489, token }
  await render()
  assert.match(container.textContent, /Required maximum gas fee: 0.000249 ETH/)
})

test('a token gas warning ignores another network balance and missing native data', async () => {
  state.swap.source_token = { symbol: 'USDT', decimals: 18, contract: '0xtoken' }
  state.balances = [
    { network: network.name, token: 'USDT', amount: 100, isNativeCurrency: false },
    { network: 'OTHER_NETWORK', token: 'ETH', amount: 0, isNativeCurrency: true },
  ]
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas/)
  state.balances[1].network = network.name
  state.gasData = undefined
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas/)
})

function setGaslessTokenDeposit() {
  state.walletId = 'gasless-wallet'
  state.wallets = [{ id: state.walletId, asSourceSupportedNetworks: [network.name] }]
  state.swap.source_token = {
    symbol: 'USDC', decimals: 6, precision: 6, contract: '0xtoken',
    supports_gasless_deposit: true, gasless_standard: 'eip3009',
  }
  state.balances = [
    { network: network.name, token: 'USDC', amount: 100, isNativeCurrency: false },
    { network: network.name, token: token.symbol, amount: 0, isNativeCurrency: true },
  ]
  state.gasData = { gas: 0.00001, maxFee: 0.00006, token }
}

test('the fee row follows the draft preference until the created swap has its own workflow', async () => {
  const passthrough = ({ children }) => children
  const { GasFeeView } = loadSource('components/Pages/Swap/Form/FeeDetails/SwapQuote/GasFeeView.tsx', {
    '@/components/Buttons/toggleButton': { default: ({ ariaLabel, onChange, value }) =>
      createElement('button', { 'aria-label': ariaLabel, onClick: () => onChange(!value) }) },
    '@layerswap/ui-kit/internal': { Tooltip: passthrough, TooltipTrigger: passthrough, TooltipContent: () => null },
    '../GaslessBadge': { default: () => 'Gasless' },
    '../../../Withdraw/Presentation/QuoteEstimateRows': { RowWrapper: ({ title, children }) => [title, children] },
  })
  const { GasFee } = loadSource('components/Pages/Swap/Form/FeeDetails/SwapQuote/DetailedEstimates.tsx', {
    './GasFeeView': { GasFeeView }, './DetailedEstimatesView': {}, '@layerswap/ui-kit/internal': {}, '../Slippage': {},
    '@/context/swapAccounts': await import(mockUrl), '@/hooks/useWallet': await import(walletUrl),
    '@/helpers/gasless': await import('../dist/esm/helpers/gasless.js'),
    '@/helpers/tokenHelper': { resolveTokenUsdPrice: () => 3000 },
    '@/lib/address/Address': {}, '@/lib/nft/useSWRNftBalance': {},
    '@/lib/gases/useSWRGas': { default: () => ({}) },
    '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore },
  })
  function FeeRow() {
    const { gasEstimate } = useWithdrawBalance()
    return createElement(GasFee, { values: { gasEstimate, from: network, fromAsset: state.swap.source_token, depositMethod: 'wallet' } })
  }
  const renderFee = () => act(() => root.render(createElement(FeeRow)))
  setGaslessTokenDeposit()
  await renderFee()
  assert.match(container.textContent, /Gasless/)
  await act(() => container.querySelector('button').click())
  assert.match(container.textContent, /Estimated gas fee.*\$0\.03/)
  await act(() => container.querySelector('button').click())
  state.swapId = 'restored'
  await renderFee()
  assert.doesNotMatch(container.textContent, /Gasless/)
  const signature = { type: 'sign', step: 'sign', status: 'action_required', signing_standard: 'eip3009' }
  state.actions = [signature, { step: 'publish', status: 'pending' }]
  await renderFee()
  assert.doesNotMatch(container.textContent, /Gasless/)
  assert.match(container.textContent, /Estimated gas fee.*\$0\.03/)
  assert.ok(container.querySelector('[aria-label="Gasless preference for new swaps"]'))
  state.actions = [signature]
  await act(() => useGaslessPreferenceStore.getState().setGaslessEnabled(false))
  assert.match(container.textContent, /Gasless/)
  assert.doesNotMatch(container.textContent, /\$0\.03/)
})

test('a gasless draft with zero native funds has no gas warning until standard transfer is selected', async () => {
  setGaslessTokenDeposit()
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas|Add ETH/)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])

  await act(() => useGaslessPreferenceStore.getState().switchToStandardTransfer())
  assert.match(container.textContent, /Required maximum gas fee: 0.00006 ETH/)
  assert.match(container.textContent, /Available native balance: 0 ETH/)
  assert.equal(sendButton().disabled, false)
})

test('a restored gasless deposit follows its actions despite a disabled preference', async () => {
  setGaslessTokenDeposit()
  state.swapId = 'restored-gasless'
  state.swapDetails = { ...state.swap, id: state.swapId }
  state.actions = [{ type: 'sign', step: 'sign', status: 'action_required', signing_standard: 'eip3009' }]
  useGaslessPreferenceStore.getState().setGaslessEnabled(false)
  await render()
  assert.equal(state.gasRequests.at(-1)[5].enabled, false)
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas|Add ETH/)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])
})

test('a restored self-paid swap keeps the native funding warning despite gasless capability and preference', async () => {
  setGaslessTokenDeposit()
  state.swapId = 'restored-self-paid'
  state.swapDetails = { ...state.swap, id: state.swapId }
  state.actions = [
    { type: 'sign', step: 'sign', status: 'action_required', signing_standard: 'eip3009' },
    { step: 'publish', status: 'pending' },
  ]
  await render()
  const request = state.gasRequests.at(-1)
  assert.equal(request[3], undefined)
  assert.equal(request[5].estimateWithoutAmount, true)
  assert.match(container.textContent, /Required maximum gas fee: 0.00006 ETH/)
  assert.equal(sendButton().disabled, false)
  assert.deepEqual(blocks(), [])
})

test('a self-paid approval batch checks gas before a single transfer value exists', async () => {
  const { resolveAtomicDepositActions } = await import('../dist/esm/lib/atomicBatchActions.js')
  const fixture = JSON.parse(readFileSync(new URL('./fixtures/atomic-batch.json', import.meta.url)))
  state.swapId = 'restored-batch'
  state.swap = { ...fixture.swap, source_network: { ...fixture.network, token } }
  state.walletAddress = fixture.account
  state.actions = resolveAtomicDepositActions(fixture.deposit_actions.zero_allowance)
  state.balances = [
    { network: fixture.network.name, token: 'ARB', amount: 1, isNativeCurrency: false },
    { network: fixture.network.name, token: 'ETH', amount: 0, isNativeCurrency: true },
  ]
  state.gasData = { gas: 0.00001, maxFee: 0.00006, token }
  await render()
  const request = state.gasRequests.at(-1)
  assert.equal(request[3], undefined)
  assert.equal(request[5].estimateWithoutAmount, true)
  assert.equal(request[5].enabled, true)
  assert.match(container.textContent, /Required maximum gas fee: 0.00006 ETH/)
  assert.equal(sendButton().disabled, false)
  state.balances[1].amount = 0.00006
  await render()
  assert.doesNotMatch(container.textContent, /Insufficient balance for gas/)
  let estimate
  function Review() {
    estimate = useWithdrawBalance().gasEstimate
    return null
  }
  state.gasLoading = true
  await act(() => root.render(createElement(Review)))
  assert.equal(estimate.isGasLoading, true)
  state.gasLoading = false
  await act(() => root.render(createElement(Review)))
  assert.equal(estimate.isPreliminary, true)
  assert.deepEqual(estimate.gasData, gasUnits(state.gasData))
})

test('a restored ERC-20 publication checks gas without comparing native call value to token funds', async () => {
  setGaslessTokenDeposit()
  state.swapId = 'restored'
  state.swap.requested_amount = '500'
  state.actions = [{
    type: 'transfer', status: 'action_required', step: 'publish', to_address: 'recipient',
    call_data: '0x1234', amount_in_base_units: '0',
  }]
  await render()
  assert.equal(state.gasRequests.at(-1)[3], 0n)
  assert.match(container.textContent, /Required maximum gas fee/)
  assert.deepEqual(blocks(), [])
  assert.ok(sendButton())
})
