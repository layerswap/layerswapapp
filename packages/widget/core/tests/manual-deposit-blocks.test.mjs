import assert from 'node:assert/strict'
import test, { after, afterEach, beforeEach } from 'node:test'
import React, { act, createElement, StrictMode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import useSWR, { SWRConfig } from 'swr'
import { loadSource } from './helpers/source.mjs'

const dom = new JSDOM('<!doctype html><html><body></body></html>')
const previous = Object.getOwnPropertyDescriptors(globalThis)
for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true })) {
  Object.defineProperty(globalThis, key, { configurable: true, value, writable: true })
}
const { createRoot } = await import('react-dom/client')
const state = {}
const events = []
const widgetTypes = await import('@layerswap/widget-types')
const callbacks = {
  useCallbacks: () => ({
    onSwapLifecycle: event => events.push(event),
    getLatestLifecycleEvent: () => events.at(-1),
  }),
  useOptionalCallbacks: () => ({}),
}
const layout = { useClientLayoutEffect: React.useLayoutEffect }
const { useTransferBlocked } = loadSource('hooks/useTransferBlocked.ts', {
  react: React, '@/hooks/useClientLayoutEffect': layout, '@/context/callbackProvider': callbacks,
  '@layerswap/widget-types': widgetTypes,
})
const { useLifecycleObservation } = loadSource('hooks/useLifecycleObservation.ts', {
  react: React, '@/hooks/useClientLayoutEffect': layout, '@/context/callbackProvider': callbacks,
  '@layerswap/widget-types': widgetTypes,
})
const button = ({ children, onClick, isSubmitting, isDisabled, type }) => {
  if (children === 'Retry') state.retryAction = onClick
  return createElement('button', { onClick, type, disabled: isSubmitting || isDisabled }, children)
}
const empty = () => null
const recoveryView = loadSource('components/Pages/Swap/Form/DepositAddressForm/DepositAddressRecoveryView.tsx', {
  '@/components/Buttons/submitButton': { default: button },
  '@/components/Icons/FailIcon': { default: empty },
  '@/lib/depositAddressError': loadSource('lib/depositAddressError.ts'),
  '../SecondaryComponents/validationError/ErrorDisplay': loadSource(
    'components/Pages/Swap/Form/SecondaryComponents/validationError/ErrorDisplay.tsx', { react: React },
  ),
})
const { useManualWithdrawController } = loadSource('components/Pages/Swap/Withdraw/ManualWithdraw.tsx', {
  react: React,
  '@layerswap/widget-types': widgetTypes,
  './TransferBlock': loadSource('components/Pages/Swap/Withdraw/TransferBlock.tsx', {
    '@/context/callbackProvider': callbacks,
    '@/context/swap': { useSwapDataState: () => ({ swapBasicData, ...state }) },
    '@/hooks/useTransferBlocked': { useTransferBlocked },
    '@/lib/swapLifecycle': { lifecycleContextFromSwap: (_, swap) => ({ swapId: swap?.id }) },
  }),
  '@/lib/depositAddressError': loadSource('lib/depositAddressError.ts'),
  '../Form/DepositAddressForm/DepositAddressRecoveryView': recoveryView,
  './Presentation/ManualSourceSelectorView': { ManualSourceSelectorView: ({ onSelect }) => { state.selectSource = onSelect; return createElement('span', null, 'Source selector') } },
  './Presentation/DepositQRCodeView': { DepositQRCodeView: empty },
  './Presentation/ManualDepositButtonView': loadSource('components/Pages/Swap/Withdraw/Presentation/ManualDepositButtonView.tsx', { '@/components/Buttons/submitButton': { default: button } }),
  '@/components/Widget/Index': { Widget: {} },
  '@/context/asyncModal': { useAsyncModal: () => ({}) },
  '@/context/settings': { useInitialSettings: () => ({}) },
  '@/context/swap': { useSwapDataState: () => state, useSwapDataUpdate: () => ({
    mutateSwap: async () => { state.swapRetries++; await state.refreshSwap?.() },
    mutateDepositActions: async () => { state.retries++; if (state.mutate) return state.mutate(); await state.refresh?.() },
    createSwap: async values => { state.replacements.push(values); return { swap: { id: 'replacement' } } },
    setSwapId(id) { state.swapId = id },
  }) },
  '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
  '@/hooks/useExchangeNetworks': { default: () => ({}) },
  '@/hooks/useWallet': { default: () => ({ wallets: [] }) },
  '@/lib/address/Address': { Address: { isValid: () => false } },
  '@/stores/addressBookStore': { useAddressName: () => undefined },
  '@layerswap/utils/react': { useCopyClipboard: () => [false, () => { state.copies++ }] },
  '@layerswap/ui-kit/internal': { CopyButton: empty, ExtendedAddress: empty },
  '../Form/FeeDetails': { default: empty },
  './Presentation/ManualInstructionsView': { ManualInstructionsView: ({ depositAddress, depositAmount, sourceSelector, amountCopy, qr, loading }) => {
    state.loading = loading
    state.depositAmount = depositAmount
    state.amountToCopy = amountCopy?.props?.toCopy
    state.qrAddress = qr?.props?.depositAddress
    return createElement('section', null, 'Amount and quote', sourceSelector, depositAddress || 'Loading address')
  } },
  './QuoteUpdate': { handleLimitsUpdate: () => { if (state.decline) throw new Error('Declined network change') } },
  '@/context/callbackProvider': callbacks,
  '@/lib/swapLifecycle': { lifecycleContextFromSwap: (_, swap) => ({ swapId: swap?.id }) },
  '@/hooks/useLifecycleObservation': { useLifecycleObservation },
})
let root, container
const swapBasicData = { source_network: { name: 'source' }, destination_network: { name: 'destination' }, source_token: { symbol: 'ETH', decimals: 18 }, destination_token: { symbol: 'ETH' }, requested_amount: '1' }
function View() {
  const request = useSWR(state.realSWR ? 'deposit-actions' : null, () => state.fetchActions(), { revalidateOnFocus: false, shouldRetryOnError: false })
  if (state.realSWR) {
    state.actions = request.data
    state.depositActionsError = request.error?.message
    state.mutate = request.mutate
  }
  const model = useManualWithdrawController({ swapBasicData: state.swapDetails ?? swapBasicData, depositActions: state.actions }, state.active)
  return createElement(React.Fragment, null, model.controls, state.active ? model.footer : null)
}
const render = () => act(async () => {
  root.render(createElement(StrictMode, null, createElement(SWRConfig, { value: { provider: () => new Map() } }, createElement(View))))
})
beforeEach(() => {
  state.replacements = []
  state.decline = false
  state.swapId = 'manual-swap'
  state.swapDetails = { ...swapBasicData, id: state.swapId }
  state.swapDetailsError = undefined
  state.swapRetries = 0
  state.refreshSwap = undefined
  Object.assign(state, { actions: undefined, depositActionsError: undefined, active: true, retries: 0, copies: 0, refresh: undefined, mutate: undefined, retryAction: undefined, realSWR: false })
  events.length = 0
  container = document.createElement('div'); document.body.append(container); root = createRoot(container)
})
afterEach(async () => { await act(() => root.unmount()); container.remove() })
after(() => {
  dom.window.close()
  for (const key of ['window', 'document', 'IS_REACT_ACT_ENVIRONMENT']) {
    if (previous[key]) Object.defineProperty(globalThis, key, previous[key]); else delete globalThis[key]
  }
})
test('loading does not report a block or await a deposit and disables copying', async () => {
  await render()
  assert.deepEqual(events, [])
  assert.equal(container.querySelector('button').disabled, true)
})

test('manual copy uses the deposit action units and never falls back to the displayed amount', async () => {
  state.actions = [
    { type: 'transfer', step: 'approve', to_address: 'approval', amount_in_base_units: '0' },
    { type: 'manual_transfer', to_address: 'deposit', amount_in_base_units: '1000000000000000001' },
  ]
  await render()
  assert.equal(state.depositAmount, '1.000000000000000001')
  assert.equal(state.amountToCopy, state.depositAmount)
  state.actions = [{ type: 'manual_transfer', to_address: 'deposit', amount: 1 }]
  await render()
  assert.equal(state.amountToCopy, undefined)
  assert.equal(container.querySelector('button').disabled, false)
})

test('exchange instructions require positive exact units before exposing an address or reporting readiness', async () => {
  state.swapDetails.source_exchange = { name: 'exchange' }
  const action = { type: 'manual_transfer', to_address: 'exchange-address', amount: 1 }
  for (const amount_in_base_units of [undefined, '1.1', '-1', '0']) {
    state.actions = [{ ...action, amount_in_base_units }]
    await render()
    assert.equal(container.querySelector('button').textContent, 'Retry')
    assert.match(container.querySelector('[role="alert"]').textContent, /deposit amount/i)
    assert.doesNotMatch(container.textContent, /exchange-address/)
    assert.equal(state.qrAddress, undefined)
    assert.equal(state.amountToCopy, undefined)
  }
  assert.deepEqual(events.map(e => e.step), ['transfer_blocked'])
  state.refresh = () => { state.actions = [{ ...action, amount_in_base_units: '1000000000000000001' }] }
  await act(async () => state.retryAction())
  await render()
  assert.equal(state.retries, 1)
  assert.equal(state.replacements.length, 0)
  assert.equal(state.qrAddress, action.to_address)
  assert.equal(state.amountToCopy, '1.000000000000000001')
  assert.equal(events.at(-1).step, 'awaiting_user_deposit')
  await act(async () => container.querySelector('button').click())
  assert.equal(state.copies, 1)
})

test('manual instructions do not render or offer to copy the requested amount without exact units', () => {
  const { ManualInstructionsView } = loadSource('components/Pages/Swap/Withdraw/Presentation/ManualInstructionsView.tsx', {
    '@/components/Widget/Content': { default: ({ children }) => children },
    '@/components/Common/RecipientAddressView': { RecipientAddressView: empty },
    '@/lib/address/Address': {},
    '@layerswap/ui-kit/internal': { ImageWithFallback: empty },
  })
  const instructions = depositAmount => renderToStaticMarkup(createElement(ManualInstructionsView, {
    swapBasicData: { ...swapBasicData, source_exchange: { name: 'exchange' }, requested_amount: '987.654' },
    depositAmount,
    sourceSelector: 'Choose network',
    amountCopy: 'Copy amount',
  }))
  assert.doesNotMatch(instructions(undefined), /987\.654|Copy amount|Choose network/)
  assert.match(instructions('1'), /Choose network/)
})

for (const first of ['action', 'details']) {
  test(`exchange network change waits for matching instructions when ${first} arrives first`, async () => {
    const oldDecimals = first === 'action' ? 6 : 18
    const oldToken = { symbol: 'USDT', decimals: oldDecimals }
    const token = { symbol: 'USDT', decimals: oldDecimals === 6 ? 18 : 6 }
    const network = { name: 'new-network', type: 'evm' }
    state.swapDetails.source_token = oldToken
    state.swapDetails.source_exchange = { name: 'exchange' }
    state.actions = [{ type: 'manual_transfer', to_address: 'old-address', amount_in_base_units: String(10n ** BigInt(oldDecimals)) }]
    await render()
    await act(async () => state.selectSource(network, token))
    assert.equal(state.replacements[0].amount, '1')
    assert.equal(state.swapId, 'replacement')

    const details = { ...state.swapDetails, id: state.swapId, source_network: network, source_token: token }
    const action = { type: 'manual_transfer', to_address: 'new-address', network, amount_in_base_units: String(10n ** BigInt(token.decimals)) }
    state.actions = first === 'action' ? [action] : undefined
    state.swapDetails = first === 'details' ? details : undefined
    await render()
    assert.equal(state.loading, true)
    assert.equal(state.depositAmount, undefined)
    assert.equal(state.amountToCopy, undefined)
    assert.doesNotMatch(container.textContent, /new-address|old-address/)
    assert.equal(container.querySelector('button').disabled, true)

    state.swapDetails = details
    state.actions = [action]
    await render()
    assert.equal(state.loading, false)
    assert.equal(state.amountToCopy, '1')
    assert.match(container.textContent, /new-address/)
  })
}

test('retrying a failed replacement fetch keeps its address hidden until matching details arrive', async () => {
  const network = { name: 'replacement-network' }
  const token = { symbol: 'ETH', decimals: 6 }
  state.actions = [{ type: 'manual_transfer', to_address: 'old-address', amount_in_base_units: '1000000000000000000' }]
  await render()
  await act(async () => state.selectSource(network, token))
  state.swapDetails = undefined
  state.swapDetailsError = 'Could not load swap details'
  state.actions = [{ type: 'manual_transfer', network, token, to_address: 'new-address', amount_in_base_units: '1000000' }]
  await render()
  assert.match(container.querySelector('[role="alert"]').textContent, /Could not load swap details/)
  assert.equal(container.querySelector('button').textContent, 'Retry')
  assert.doesNotMatch(container.textContent, /new-address|old-address/)
  assert.equal(events.at(-1).reasonCode, 'swap_error')

  const pending = Promise.withResolvers()
  state.refreshSwap = () => pending.promise
  const retry = state.retryAction
  let request
  await act(async () => {
    request = retry()
    await retry()
  })
  assert.equal(state.swapRetries, 1)
  assert.equal(container.querySelector('button').disabled, true)
  assert.doesNotMatch(container.textContent, /new-address|old-address/)
  await act(async () => { pending.resolve(); await request })
  assert.equal(container.querySelector('button').disabled, false)

  state.refreshSwap = () => {
    state.swapDetailsError = undefined
    state.swapDetails = { ...swapBasicData, id: state.swapId, source_network: network, source_token: token }
  }
  await act(async () => state.retryAction())
  await render()
  assert.equal(state.swapId, 'replacement')
  assert.equal(state.replacements.length, 1)
  assert.equal(state.swapRetries, 2)
  assert.equal(state.retries, 0, 'the current action is already cached')
  assert.equal(state.amountToCopy, '1')
  assert.match(container.textContent, /new-address/)
  assert.equal(events.at(-1).step, 'awaiting_user_deposit')
})

test('a stale swap or conflicting action metadata cannot supply instructions', async () => {
  const action = { type: 'manual_transfer', to_address: 'stale-address', amount_in_base_units: '1000000' }
  for (const [id, mismatch] of [
    ['manual-swap', { network: { name: 'other' } }],
    ['manual-swap', { token: { symbol: 'ETH', decimals: 6 } }],
    ['manual-swap', { token: { symbol: 'USDC', decimals: 18 } }],
    ['another-swap', {}],
  ]) {
    state.swapId = id
    state.actions = [{ ...action, ...mismatch }]
    await render()
    assert.equal(state.amountToCopy, undefined)
    assert.equal(state.depositAmount, undefined)
    assert.doesNotMatch(container.textContent, /stale-address/)
  }
})
for (const error of [false, true]) {
  test(`settled missing address reports once and retries to usable instructions (error=${error})`, async () => {
    state.actions = error ? undefined : []
    state.depositActionsError = error ? 'API unavailable' : undefined
    await render(); await render()
    assert.deepEqual(events.map(event => event.reasonCode), ['deposit_actions_unavailable'])
    assert.match(container.textContent, /No deposit address|API unavailable/)
    assert.match(container.querySelector('[role="alert"]').textContent, /Couldn't generate deposit address/)
    assert.equal(container.querySelector('button').type, 'button')
    assert.match(container.textContent, /Amount and quoteSource selector/)
    assert.equal(events[0].stage, 'input_transfer')
    state.refresh = () => { state.actions = [{ type: 'manual_transfer', to_address: 'usable-address' }]; state.depositActionsError = undefined }
    await act(async () => container.querySelector('button').click())
    await render()
    assert.equal(state.retries, 1)
    assert.match(container.textContent, /usable-address/)
    assert.deepEqual(events.map(event => event.step), ['transfer_blocked', 'awaiting_user_deposit'])
    await render()
    assert.equal(events.length, 2)
  })
}
test('unrendered manual controls cannot report a block', async () => {
  state.actions = []; state.active = false
  await render()
  assert.deepEqual(events, [])
})

test('a retry retaining the shared error does not repeat the mounted block', async () => {
  state.actions = []
  state.refresh = () => { state.depositActionsError = 'Still unavailable' }
  await render()
  await act(async () => container.querySelector('button').click())
  await render()
  assert.equal(state.retries, 1)
  assert.equal(container.querySelector('button').disabled, false)
  assert.deepEqual(events.map(event => event.reasonCode), ['deposit_actions_unavailable'])
})

test('cached usable instructions remain available after a refresh error', async () => {
  state.actions = [{ type: 'manual_transfer', to_address: 'cached-address' }]
  state.depositActionsError = 'Refresh failed'
  await render()
  assert.match(container.textContent, /cached-address/)
  assert.equal(container.querySelector('button').disabled, false)
  assert.deepEqual(events.map(event => event.step), ['awaiting_user_deposit'])
})


test('real SWR failure, overlapping retry invocations, and recovery preserve the body', async () => {
  state.realSWR = true
  state.fetchActions = async () => { throw new Error('Read failed') }
  await render()
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
  assert.deepEqual(events.map(event => event.reasonCode), ['deposit_actions_unavailable'])
  assert.match(container.textContent, /Amount and quoteSource selector/)
  let finish
  let calls = 0
  state.fetchActions = () => { calls++; return new Promise(resolve => { finish = resolve }) }
  const retry = state.retryAction
  let firstRetry
  await act(async () => {
    firstRetry = retry()
    await retry()
  })
  assert.equal(state.retries, 1)
  assert.equal(calls, 1)
  assert.equal(container.querySelector('button').disabled, true)
  await act(async () => {
    finish([{ type: 'manual_transfer', to_address: 'swr-address' }])
    await firstRetry
  })
  assert.match(container.textContent, /swr-address/)
  assert.deepEqual(events.map(event => event.step), ['transfer_blocked', 'awaiting_user_deposit'])
})

test('source changes require the exact deposit amount, independent of the displayed request', async () => {
  const network = { name: 'replacement' }
  const token = { symbol: 'ETH', decimals: 6 }
  state.actions = [{ type: 'manual_transfer', to_address: 'original-address' }]
  await render()
  await act(async () => state.selectSource(network, token))
  assert.equal(state.replacements.length, 0)
  state.actions[0].amount_in_base_units = '2345678000000000000'
  await render()
  await act(async () => state.selectSource(network, token))
  assert.equal(state.replacements.length, 1)
  assert.equal(state.replacements[0].amount, '2.345678')
  assert.equal(state.replacements[0].fromAsset, token)
})

test('a declined source change does not re-emit awaiting-user-deposit', async () => {
  state.decline = true
  state.actions = [{ type: 'manual_transfer', to_address: 'original-address', amount_in_base_units: '1000000000000000000' }]
  await render()
  const originalError = console.error
  console.error = () => {}
  try {
    await act(async () => state.selectSource(swapBasicData.source_network, swapBasicData.source_token))
  } finally {
    console.error = originalError
  }
  assert.equal(state.replacements.length, 0)
  assert.deepEqual(events.map(event => event.step), ['awaiting_user_deposit'])
})
