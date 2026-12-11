import assert from 'node:assert/strict'
import test, { beforeEach, afterEach, after } from 'node:test'
import { act, createElement } from 'react'
import { JSDOM } from 'jsdom'
import { create } from 'zustand'
import { createSwapContext } from './helpers/swap-context.mjs'
import { loadSource, amountPresets } from './helpers/source.mjs'
import { createPresetPreparation } from './helpers/preset-preparation.mjs'

const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://widget.example' })
const previousGlobals = Object.getOwnPropertyDescriptors(globalThis)
const testGlobals = {
  window: dom.window,
  document: dom.window.document,
  localStorage: dom.window.localStorage,
  IS_REACT_ACT_ENVIRONMENT: true,
}
for (const [key, value] of Object.entries(testGlobals)) {
  Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
}
const { createRoot } = await import('react-dom/client')
let state
const transactionStore = create(() => ({ swapTransactions: {}, pendingSubmissions: {}, stepTransactions: {} }))
const stores = {
  useSwapTransactionStore: transactionStore,
  useGaslessAuthorizationStore: create(() => ({ authorizations: {} })),
  useDepositSignatureStore: create(() => ({ signatures: {}, removeDepositSignature() {} })),
}
const swapCreation = loadSource('lib/swapCreation.ts', {
  '@layerswap/widget-types': { getErrorOccurrenceId: () => 'test-error' },
  '@/lib/ErrorHandler': { ErrorHandler: () => {} },
  './swapLifecycle': { lifecycleErrorDetails: () => ({}) },
  './amountPresets': amountPresets,
})
const context = createSwapContext({
  Client: class {
    async CreateSwapAsync(params) {
      state.created.push(params)
      if (state.request) {
        await state.request(params)
      }
      return {
        data: {
          swap: {
            id: state.created.length === 1 ? 'created' : `created-${state.created.length}`,
            source_address: 'source',
            requested_amount: params.amount,
          },
          deposit_actions: state.depositActions,
        },
      }
    }
  },
  getSwapId: () => undefined, getAccount: () => state.account,
  stores,
  swr: { default: () => ({}) },
  overrides: {
    './callbackProvider': { useCallbacks: () => ({
      onSwapCreate: response => state.announced.push(response.swap.id),
      onSwapLifecycle: event => state.lifecycle.push(event),
    }) },
    '@/stores/swapRouteHistoryStore': { recordSwapRouteHistory: response => state.history.push(response.swap.id) },
    '@/stores/contractAddressStore': { useContractAddressStore: () => ({ checkContractStatus: async () => ({ sourceIsContract: false }) }) },
    '@/lib/preparePresetAmount': { startPresetPreparation: async (...args) => {
      state.prepares++
      if (state.prepare) {
        return state.prepare(...args)
      }
      // The confirmation check estimates live; the post-creation check supplies the deposit fee.
      return {
        calculate: (gasFloor, estimateGas) => estimateGas
          ? state.verify(gasFloor, estimateGas)
          : state.preparation.promise,
      }
    } },
    '@/lib/depositActionGas': { estimateDepositActionGas: async (...args) => state.estimateDepositGas
      ? state.estimateDepositGas(...args)
      : state.depositGas },
    '@/hooks/useWithdrawalProvider': { useWithdrawalProvider: () => state.provider },
    '@/helpers/gasless': { isGaslessCapableRoute: () => false },
    '@/lib/extendedRoutes/registry': { resolveExtendedRoutePlan: () => undefined },
    '@/helpers/swapFlow': loadSource('helpers/swapFlow.ts'),
    '@/lib/swapLifecycle': { lifecycleContextFromForm: values => ({ requestedAmount: values.amount }) },
    '@/lib/swapCreation': swapCreation,
  },
})
const token = { symbol: 'ETH', decimals: 18 }
const network = { name: 'BASE_MAINNET', token }
let root, container, data, updates, values
function Probe() {
  data = context.useSwapDataState()
  updates = context.useSwapDataUpdate()
  return createElement('button', { disabled: !updates.canAdjustAmount() }, 'Adjust amount')
}
const render = key => act(() => root.render(createElement(context.SwapDataProvider, { key }, createElement(Probe))))

async function setDraft(overrides) {
  values = { ...values, ...overrides }
  await act(() => updates.setSubmitedFormValues(values))
}

function setDepositGas(gas) {
  state.depositActions = [{
    type: 'transfer',
    step: 'deposit',
    status: 'action_required',
    to_address: 'deposit',
    amount: Number(values.amount),
  }]
  state.depositGas = { gas, token }
}

function setDepositFeesByRequest(fees) {
  const feesByAction = new Map()
  const estimatedAmounts = []
  state.request = async params => {
    const action = {
      type: 'transfer',
      step: 'deposit',
      status: 'action_required',
      to_address: `deposit-${state.created.length}`,
      amount: Number(params.amount),
    }
    state.depositActions = [action]
    feesByAction.set(action, fees[state.created.length - 1])
  }
  state.estimateDepositGas = async (actions, sent) => {
    const action = actions?.[0]
    assert.equal(action?.amount, Number(sent.amount), 'estimate the action for the amount being sent')
    estimatedAmounts.push(sent.amount)
    // Key by the returned action so reusing the first swap's action also fails.
    const gas = feesByAction.get(action)
    assert.ok(gas, 'each created swap must have its own deposit fee')
    return gas
  }
  return estimatedAmounts
}

beforeEach(async () => {
  transactionStore.setState({ swapTransactions: {}, pendingSubmissions: {}, stepTransactions: {} })
  stores.useGaslessAuthorizationStore.setState({ authorizations: {} })
  stores.useDepositSignatureStore.setState({ signatures: {} })
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  state = {
    account: { id: 'wallet', address: 'source' },
    created: [],
    announced: [],
    lifecycle: [],
    history: [],
    prepares: 0,
    preparation: Promise.withResolvers(),
    verification: Promise.withResolvers(),
  }
  state.verify = () => state.verification.promise
  values = {
    from: network,
    to: network,
    fromAsset: token,
    toAsset: token,
    amount: '0.9',
    destination_address: 'destination',
    depositMethod: 'wallet',
    amountMode: 'max',
    amountPresetSource: amountPresets.amountPresetSource(network.name, token.symbol, 'wallet', 'source'),
  }
  await render()
  await act(() => {
    updates.setSubmitedFormValues(values)
    updates.setSwapViewMounted(true)
  })
})
afterEach(async () => {
  await act(() => root.unmount())
  container.remove()
})
after(() => {
  dom.window.close()
  for (const key of Object.keys(testGlobals)) {
    if (previousGlobals[key]) {
      Object.defineProperty(globalThis, key, previousGlobals[key])
    } else {
      delete globalThis[key]
    }
  }
})

for (const mode of ['min', 'max']) {
  for (const firstSubmit of [true, false]) {
    test(`${mode}: direct exchange submission succeeds ${firstSubmit ? 'before any draft has rendered' : 'after changing source routes'}`, async () => {
      state.account = undefined
      await render(firstSubmit ? 'fresh' : undefined)
      if (firstSubmit) assert.equal(data.swapBasicData, undefined)
      const source = firstSubmit ? network : { ...network, name: 'OTHER_MAINNET' }
      const submitted = { ...values, from: source, amountMode: mode, depositMethod: 'deposit_address', fromExchange: { name: 'exchange' },
        amountPresetSource: amountPresets.amountPresetSource(source.name, token.symbol) }
      state.preparation.resolve(submitted.amount)
      await act(async () => {
        // FormWrapper submits and creates in one event, without an intervening render.
        updates.setSubmitedFormValues(submitted)
        await updates.createSwap(submitted, {})
      })
      assert.equal(state.prepares, 0)
      assert.equal(state.created.length, 1)
      assert.equal(state.created[0].source_network, source.name)
      assert.equal(state.created[0].amount, submitted.amount)
      assert.equal(state.created[0].use_deposit_address, true)
    })
  }
}

test('non-wallet submissions discard stale preset metadata without changing the submitted amount', async () => {
  const submitted = { ...values, depositMethod: 'deposit_address',
    amountPresetSource: amountPresets.amountPresetSource('OTHER_MAINNET', token.symbol),
    amountPresetPending: true, amountPresetError: 'old error', amountPresetBalance: 1 }
  await act(async () => {
    updates.setSubmitedFormValues(submitted)
    await updates.createSwap(submitted, {})
  })
  assert.equal(state.prepares, 0)
  assert.equal(state.created[0].amount, submitted.amount)
  assert.equal(data.swapBasicData.amountMode, 'fixed')
  assert.equal(data.swapBasicData.amountPresetPending, false)
  assert.equal(data.swapBasicData.amountPresetSource, undefined)
  assert.equal(data.swapBasicData.amountPresetError, undefined)
  assert.equal(data.swapBasicData.amountPresetBalance, undefined)
  await act(() => updates.syncAmountPresetDraft({ ...submitted, amount: '0.1' }))
  assert.equal(data.swapBasicData.requested_amount, submitted.amount)
})

test('an unresolved provider submission disables adjustment until its marker is cleared', async () => {
  await act(() => updates.setSwapId('existing'))
  assert.equal(container.querySelector('button').disabled, false)
  await act(() => transactionStore.setState({ pendingSubmissions: { existing: true, other: true } }))
  assert.equal(updates.canAdjustAmount(), false)
  assert.equal(container.querySelector('button').disabled, true, 'marker updates must reach the disabled view')
  assert.equal(data.swapId, 'existing')
  await act(() => transactionStore.setState({ pendingSubmissions: { other: true } }))
  assert.equal(updates.canAdjustAmount(), true, 'a definitively unsubmitted attempt can be adjusted')
  assert.equal(container.querySelector('button').disabled, false)
})

test('a provider submission arriving between render and click prevents detaching the swap', async () => {
  await act(() => updates.setSwapId('existing'))
  const guardAtRender = updates.canAdjustAmount
  await act(() => {
    transactionStore.setState({ pendingSubmissions: { existing: true } })
    assert.equal(guardAtRender(), false, 'read the marker synchronously, before a rerender')
    if (guardAtRender()) updates.startFreshSwapAttempt()
  })
  assert.equal(data.swapId, 'existing')
})

test('a changed final Max updates the draft and stops before creation', async () => {
  let pending, rejected
  await act(() => {
    pending = updates.createSwap(values, {})
    rejected = assert.rejects(pending, amountPresets.AmountPresetChangedError)
    assert.equal(updates.syncAmountPresetDraft({ ...values, amount: '0.8' }), false, 'Synchronous lock rejects late refreshes before rerender')
  })
  assert.equal(data.amountPresetLocked, true)
  assert.equal(updates.canAdjustAmount(), false)
  assert.deepEqual(state.lifecycle.map(event => event.step), ['swap_creation_started'])
  await act(async () => { state.preparation.resolve('0.85'); await rejected })
  assert.deepEqual(state.lifecycle.map(event => event.step), ['swap_creation_started', 'swap_creation_failed'])
  assert.equal(state.lifecycle.at(-1).outcome, 'blocked')
  assert.equal(state.lifecycle.at(-1).reasonCode, 'amount_adjustment_required')
  assert.equal(state.created.length, 0)
  assert.equal(data.swapBasicData.requested_amount, '0.85')
  assert.equal(data.presetRevisionNotice, amountPresets.AMOUNT_ADJUSTMENT_MESSAGE)
  assert.equal(data.quoteIsLoading, false)
  assert.equal(data.amountPresetLocked, false, 'the revised draft resumes normal live updates')
})

for (const mode of ['min', 'half', 'max']) {
  test(`${mode}: unchanged confirmation creates exactly the reviewed amount and freezes the draft`, async () => {
    await setDraft({ amountMode: mode })
    let pending
    await act(() => { pending = updates.createSwap(values, {}) })
    await act(async () => {
      // Equivalent numeric formatting must not prompt for another review.
      state.preparation.resolve('0.900')
      await pending
    })
    assert.equal(state.created.length, 1)
    assert.equal(state.created[0].amount, values.amount)
    assert.equal('amountMode' in state.created[0], false, 'the preset is local intent, not an API field')
    assert.equal(data.amountPresetLocked, true, 'creation must freeze before the caller attaches the swap id')
    await act(() => {
      assert.equal(updates.syncAmountPresetDraft({ ...values, amount: '0.1' }), false)
    })
    assert.equal(data.swapBasicData.requested_amount, values.amount)
  })
}

test('an account change during preparation cannot create a swap for the previous account', async () => {
  let rejected
  await act(() => { rejected = assert.rejects(updates.createSwap(values, {}), /source account changed/) })
  state.account = { ...state.account, address: 'other' }
  await render()
  await act(async () => { state.preparation.resolve('0.9'); await rejected })
  assert.equal(state.created.length, 0)
})

test('failed preparation unlocks the draft without creating a swap', async () => {
  let rejected
  await act(() => { rejected = assert.rejects(updates.createSwap(values, {}), /balance unavailable/) })
  await act(async () => { state.preparation.reject(new Error('balance unavailable')); await rejected })
  assert.equal(data.amountPresetLocked, false)
  assert.equal(data.swapBasicData.requested_amount, '0.9')
  assert.equal(state.created.length, 0)
})

test('manual amounts preserve the existing creation path', async () => {
  await act(async () => { await updates.createSwap({ ...values, amountMode: 'manual' }, {}) })
  assert.equal(state.prepares, 0)
  assert.equal(state.created[0].amount, '0.9')
})

test('created swaps reject live draft syncing until an explicit fresh attempt', async () => {
  await act(() => { updates.setSwapId('existing') })
  assert.equal(data.amountPresetLocked, true)
  assert.equal(updates.syncAmountPresetDraft({ ...values, amount: '0.4' }), false)
  assert.equal(data.swapBasicData.requested_amount, '1')
  const previousRevision = data.amountPresetRevision
  await act(() => updates.startFreshSwapAttempt())
  assert.equal(data.amountPresetRevision, previousRevision + 1, 'fresh attempts must invalidate cached preset calculations')
  assert.equal(data.amountPresetLocked, false)
  assert.equal(data.swapId, undefined)
})

test('a larger fresh maximum never increases the confirmed transfer or forces a review loop', async () => {
  let pending
  await act(() => { pending = updates.createSwap(values, {}) })
  await act(async () => { state.preparation.resolve('1.1'); await pending })
  assert.equal(state.created.length, 1)
  assert.equal(state.created[0].amount, '0.9')
})

test('wallet execution locks Max synchronously before the next render', async () => {
  await act(() => {
    updates.setWalletActionExecuting(true)
    assert.equal(updates.canAdjustAmount(), false)
    assert.equal(updates.syncAmountPresetDraft({ ...values, amount: '0.3' }), false)
  })
  assert.equal(data.amountPresetLocked, true)
  assert.equal(data.swapBasicData.requested_amount, '0.9')
  await act(() => updates.setWalletActionExecuting(false))
  assert.equal(data.amountPresetLocked, false)
})

test('provider execution leases cannot release each other or the regular wallet lock', async () => {
  let releaseFirst, releaseRetry
  await act(() => {
    releaseFirst = updates.acquireWalletExecution()
    releaseRetry = updates.acquireWalletExecution()
    assert.equal(updates.canAdjustAmount(), false)
    releaseRetry()
    releaseRetry() // A cleanup must be idempotent.
    updates.setWalletActionExecuting(false)
    assert.equal(updates.canAdjustAmount(), false)
    assert.equal(updates.syncAmountPresetDraft({ ...values, amount: '0.3' }), false)
  })
  assert.equal(data.amountPresetLocked, true)
  await act(() => {
    updates.setWalletActionExecuting(true)
    releaseFirst()
    assert.equal(updates.canAdjustAmount(), false)
  })
  await act(() => updates.setWalletActionExecuting(false))
  assert.equal(data.amountPresetLocked, false)
  assert.equal(updates.canAdjustAmount(), true)
})

for (const [mode, fresh] of [['min', '1'], ['half', '0.4']]) {
  test(`${mode}: a changed final amount updates the draft and requires another confirmation`, async () => {
    await setDraft({ amountMode: mode })
    let rejected
    await act(() => { rejected = assert.rejects(updates.createSwap(values, {}), amountPresets.AmountPresetChangedError) })
    assert.equal(data.amountPresetLocked, true)
    await act(async () => { state.preparation.resolve(fresh); await rejected })
    assert.equal(state.created.length, 0)
    assert.equal(data.swapBasicData.requested_amount, fresh)
    assert.equal(data.presetRevisionNotice, amountPresets.AMOUNT_ADJUSTMENT_MESSAGE)
    assert.equal(data.swapBasicData.amountMode, mode)
    assert.equal(data.amountPresetLocked, false)
  })
}

for (const plainGas of [0.005, 0.012]) {
  test(`Half stays at its reviewed amount with a ${plainGas} plain fee and a 0.012 deposit fee`, async () => {
    await setDraft({ amountMode: 'half', amount: '0.49745' })
    state.prepare = createPresetPreparation({
      token, balance: 1, gas: plainGas, limits: { min_amount: 0.497, max_amount: 2 },
    }).startPresetPreparation
    setDepositGas(0.012)
    await act(() => updates.createSwap(values, {}))
    assert.deepEqual(state.created.map(request => request.amount), ['0.49745'])
    assert.equal(data.swapBasicData.requested_amount, '0.49745')
    assert.equal(data.presetRevisionNotice, undefined)
    assert.deepEqual(state.announced, ['created'])
  })
}

for (const [mode, amount, minimum, failedFee, failure] of [
  ['min', '0.009', 0.009, 0.0012, /Not enough ETH for network fees/],
  ['max', '0.009898', 0.009, 0.0012, /below the minimum swap amount/],
  ['half', '0.004949', 0.004, 0.006, /below the minimum swap amount/],
]) {
  test(`failed ${mode} retries wait for the floor to expire, then accept cheaper fees on the same route and account`, async t => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
    await setDraft({ amountMode: mode, amount })
    state.prepare = createPresetPreparation({
      token, balance: 0.01, gas: 0.0001, limits: { min_amount: minimum, max_amount: 2 },
    }).startPresetPreparation
    setDepositGas(failedFee)
    await act(() => assert.rejects(updates.createSwap(values, {}), failure))
    assert.equal(state.created.length, 1)
    assert.deepEqual(state.announced, [])
    assert.equal(data.amountPresetLocked, false)
    const failedFloor = data.depositGasFloor
    assert.equal(failedFloor.expiresAt, Date.now() + amountPresets.DEPOSIT_GAS_FLOOR_TTL_MS)

    setDepositGas(0.0001)
    await act(() => assert.rejects(updates.createSwap(values, {}), failure))
    assert.equal(state.created.length, 1, 'immediate retries cannot create abandoned API swaps')
    assert.equal(data.depositGasFloor, failedFloor, 'a blocked retry must not extend the deadline')
    await act(() => t.mock.timers.tick(amountPresets.DEPOSIT_GAS_FLOOR_TTL_MS - 1))
    assert.equal(data.depositGasFloor, failedFloor)
    await act(() => t.mock.timers.tick(1))
    assert.equal(data.depositGasFloor, undefined, 'expiry must publish state so live presets recalculate')

    await act(() => updates.createSwap(values, {}))
    assert.deepEqual(state.created.map(request => request.amount), [amount, amount])
    assert.deepEqual(state.announced, ['created-2'])
    assert.deepEqual(state.history, ['created-2'])
    assert.equal(data.depositGasFloor.gas.gas, 0.0001)
    assert.equal(data.depositGasFloor.expiresAt, undefined)
    assert.equal(data.swapBasicData.requested_amount, amount)
  })
}

test('a discarded amount revision expires so lower balances can recover when fees fall', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  await setDraft({ amount: '0.009898' })
  state.prepare = createPresetPreparation({
    token, balance: 0.01, gas: 0.0001, limits: { min_amount: 0.004, max_amount: 2 },
  }).startPresetPreparation
  setDepositGas(0.005)
  await act(() => assert.rejects(updates.createSwap(values, {}), amountPresets.AmountPresetChangedError))
  assert.equal(data.swapBasicData.requested_amount, '0.0049')
  assert.deepEqual(state.announced, [])
  const discardedFloor = data.depositGasFloor
  assert.equal(discardedFloor.expiresAt, Date.now() + amountPresets.DEPOSIT_GAS_FLOOR_TTL_MS,
    'a discarded candidate must retain its expiry')
  const revised = { ...values, amount: data.swapBasicData.requested_amount }

  state.prepare = createPresetPreparation({
    token, balance: 0.007, gas: 0.0001, limits: { min_amount: 0.004, max_amount: 2 },
  }).startPresetPreparation
  setDepositGas(0.0001)
  await act(() => t.mock.timers.tick(5000))
  await act(() => assert.rejects(updates.createSwap(revised, {}), /below the minimum swap amount/))
  assert.equal(state.created.length, 1, 'the observed fee still guards retries before expiry')
  assert.equal(data.depositGasFloor, discardedFloor, 'blocked retries must not extend the deadline')
  await act(() => t.mock.timers.tick(discardedFloor.expiresAt - Date.now() - 1))
  assert.equal(data.depositGasFloor, discardedFloor)
  await act(() => t.mock.timers.tick(1))
  assert.equal(data.depositGasFloor, undefined, 'expiry must allow the live preset to recalculate')

  await act(() => updates.createSwap(revised, {}))
  assert.deepEqual(state.created.map(request => request.amount), [values.amount, revised.amount])
  assert.deepEqual(state.announced, ['created-2'])
  assert.deepEqual(state.history, ['created-2'])
  assert.equal(data.swapBasicData.requested_amount, revised.amount)
  assert.equal(data.depositGasFloor.gas.gas, 0.0001)
  assert.equal(data.depositGasFloor.expiresAt, undefined, 'the accepted swap keeps the fresh fee')
})

for (const abandon of ['close drawer', 'start fresh']) {
  test(`an accepted swap's fee floor expires after ${abandon}`, async t => {
    t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
    const limits = { min_amount: 0.004, max_amount: 2 }
    await setDraft({ amount: '0.0049' })
    state.prepare = createPresetPreparation({ token, balance: 0.01, gas: 0.0001, limits }).startPresetPreparation
    setDepositGas(0.005)
    await act(async () => {
      const accepted = await updates.createSwap(values, {})
      updates.setSwapId(accepted.swap.id)
    })
    await act(() => t.mock.timers.tick(60000))
    assert.equal(data.depositGasFloor.gas.gas, 0.005)
    assert.equal(data.depositGasFloor.expiresAt, undefined)

    await act(() => {
      if (abandon === 'close drawer') updates.setSwapViewMounted(false)
      else updates.startFreshSwapAttempt()
    })
    const abandonedFloor = data.depositGasFloor
    assert.equal(abandonedFloor.expiresAt, Date.now() + 60000)
    await act(() => updates.setSwapId(undefined))
    await setDraft({ amount: '0.0049' })
    await act(() => updates.setSwapViewMounted(true))
    state.prepare = createPresetPreparation({ token, balance: 0.007, gas: 0.0001, limits }).startPresetPreparation
    setDepositGas(0.0001)
    await act(() => assert.rejects(updates.createSwap(values, {}), /below the minimum swap amount/))
    assert.equal(data.depositGasFloor, abandonedFloor)
    assert.equal(state.created.length, 1)

    await act(() => t.mock.timers.tick(60000))
    assert.equal(data.depositGasFloor, undefined)
    await act(() => updates.createSwap(values, {}))
    assert.deepEqual(state.announced, ['created', 'created-2'])
  })
}

test('a refreshed deposit fee replaces a failed floor without being cleared by its old deadline', async t => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 1000 })
  const scope = amountPresets.amountPresetGasFloorScope(values.amountPresetSource, network.name, token.symbol)
  const gas = { gas: 0.0012, token }
  await act(() => updates.setSwapId('active-swap'))
  await act(() => updates.recordDepositGasFloor({ scope, gas, expiresAt: Date.now() + amountPresets.DEPOSIT_GAS_FLOOR_TTL_MS }))
  await act(() => updates.recordDepositGasFloor({ scope, gas }))
  await act(() => t.mock.timers.tick(amountPresets.DEPOSIT_GAS_FLOOR_TTL_MS))
  assert.deepEqual(data.depositGasFloor, { scope, gas }, 'even an unchanged fee replaces the expiring observation')
})

for (const provider of [undefined, { id: 'provider' }]) {
  for (const affordable of ['0.895', '0.65']) {
    test(`${provider ? 'provider' : 'wallet'}: deposit fee revision to ${affordable} updates the draft without opening the wallet`, async () => {
      state.provider = provider
      await render()
      setDepositGas(0.2)
      state.preparation.resolve(values.amount)
      state.verification.resolve(affordable)
      await act(() => assert.rejects(updates.createSwap(values, {}), amountPresets.AmountPresetChangedError))
      assert.deepEqual(state.created.map(request => request.amount), ['0.9'], 'one candidate per confirmation')
      assert.equal(data.swapBasicData.requested_amount, affordable)
      assert.equal(data.presetRevisionNotice, amountPresets.DEPOSIT_FEE_ADJUSTMENT_MESSAGE)
      assert.equal(data.depositGasFloor.gas, state.depositGas, 'the next confirmation retains the real fee')
      assert.equal(state.lifecycle.at(-1).outcome, 'blocked')
      assert.equal(state.lifecycle.at(-1).reasonCode, 'amount_adjustment_required')
      assert.deepEqual(state.announced, [])
      assert.deepEqual(state.history, [])
    })
  }
}

for (const [nextFee, revisedAgain] of [[0.09], [0.112], [0.12, '0.8776']]) {
  test(`the next confirmation checks its own ${nextFee} deposit fee and never creates an automatic replacement`, async () => {
    state.prepare = createPresetPreparation({ token, balance: 1, gas: 0.09 }).startPresetPreparation
    const nextGas = { gas: nextFee, token }
    const estimatedAmounts = setDepositFeesByRequest([{ gas: 0.11, token }, nextGas, nextGas])
    await act(() => assert.rejects(updates.createSwap(values, {}), amountPresets.AmountPresetChangedError))
    assert.deepEqual(state.created.map(request => request.amount), ['0.9'])
    assert.equal(data.swapBasicData.requested_amount, '0.8878')
    assert.deepEqual(state.announced, [])
    assert.deepEqual(state.history, [])

    const revised = { ...values, amount: data.swapBasicData.requested_amount }
    if (revisedAgain) {
      await act(() => assert.rejects(updates.createSwap(revised, {}), amountPresets.AmountPresetChangedError))
      assert.deepEqual(state.created.map(request => request.amount), ['0.9', '0.8878'])
      assert.equal(data.swapBasicData.requested_amount, revisedAgain)
      assert.equal(data.depositGasFloor.gas, nextGas)
      assert.deepEqual(state.announced, [])
      await act(() => updates.createSwap({ ...values, amount: data.swapBasicData.requested_amount }, {}))
      assert.deepEqual(state.created.map(request => request.amount), ['0.9', '0.8878', revisedAgain])
      assert.deepEqual(state.announced, ['created-3'])
    } else {
      await act(() => updates.createSwap(revised, {}))
      assert.deepEqual(state.created.map(request => request.amount), ['0.9', '0.8878'])
      assert.equal(data.swapBasicData.requested_amount, '0.8878', 'fees inside the buffer or below it never change the confirmed amount')
      assert.deepEqual(state.announced, ['created-2'])
    }
    assert.deepEqual(estimatedAmounts, state.created.map(request => request.amount))
    assert.equal(data.depositGasFloor.gas, nextGas)
    assert.deepEqual(state.history, state.announced)
    assert.equal(data.presetRevisionNotice, undefined)
    assert.equal(state.lifecycle.at(-1).step, 'swap_created')
    assert.equal(state.lifecycle.at(-1).requestedAmount, data.swapBasicData.requested_amount)
  })
}

for (const [reviewed, revised] of [['0.9', '0.897'], ['0.0001', '0.000098']]) {
  test(`even a small reduction from ${reviewed} to ${revised} requires another confirmation`, async () => {
    await setDraft({ amount: reviewed, fromAsset: { ...token, price_in_usd: 1800 } })
    state.preparation.resolve(revised)
    await act(() => assert.rejects(updates.createSwap(values, {}), amountPresets.AmountPresetChangedError))
    assert.deepEqual(state.created, [])
    assert.equal(data.swapBasicData.requested_amount, revised)
    assert.equal(data.presetRevisionNotice, amountPresets.AMOUNT_ADJUSTMENT_MESSAGE)
    await act(() => updates.createSwap({ ...values, amount: revised }, {}))
    assert.deepEqual(state.created.map(request => request.amount), [revised])
    assert.equal(data.presetRevisionNotice, undefined)
  })
}

test('a failed request after revision leaves the revised amount available for retry', async () => {
  state.preparation.resolve('0.897')
  await act(() => assert.rejects(updates.createSwap(values, {}), amountPresets.AmountPresetChangedError))
  state.request = async () => { throw new Error('API unavailable') }
  await act(() => assert.rejects(updates.createSwap({ ...values, amount: '0.897' }, {}), /API unavailable/))
  assert.equal(data.swapBasicData.requested_amount, '0.897')
  assert.equal(data.presetRevisionNotice, undefined)
  assert.equal(state.lifecycle.at(-1).outcome, 'failed')
})

test('Min rejects a deposit fee the account cannot afford', async () => {
  await setDraft({ amountMode: 'min' })
  setDepositGas(0.1)
  state.preparation.resolve(values.amount)
  state.verify = (_floor, estimateGas) => amountPresets.calculatePresetAmount({
    network, token, balance: { amount: 0.905 }, limit: 2, minimum: 0.9,
    mode: 'min', probeAmount: values.amount, preserveAmount: true, estimateGas,
  })
  await act(() => assert.rejects(updates.createSwap(values, {}), /Not enough ETH for network fees/))
  assert.equal(data.swapBasicData.requested_amount, '0.9')
  assert.deepEqual(state.announced, [])
})

test('an account change during the deposit check cannot revise the draft or keep its fee floor', async () => {
  setDepositGas(0.2)
  state.preparation.resolve(values.amount)
  let rejected
  await act(() => { rejected = assert.rejects(updates.createSwap(values, {}), /source account changed/) })
  state.account = { ...state.account, address: 'another-account' }
  await render()
  await act(async () => { state.verification.resolve('0.65'); await rejected })
  assert.equal(data.presetRevisionNotice, undefined)
  assert.equal(data.swapBasicData.requested_amount, '0.9')
  assert.ok(data.depositGasFloor.expiresAt, 'only the expiring observation for the previous account remains')
  assert.deepEqual(state.announced, [])
})

test('an old deposit estimate cannot revise a replacement manual draft on the same account', async () => {
  const depositEstimate = Promise.withResolvers()
  state.estimateDepositGas = () => depositEstimate.promise
  state.preparation.resolve(values.amount)
  state.verification.resolve('0.65')
  let rejected
  await act(() => { rejected = assert.rejects(updates.createSwap(values, {}), /transfer details changed/i) })
  assert.equal(state.created.length, 1)
  await act(() => updates.setSwapViewMounted(false))
  await setDraft({ amountMode: 'manual', amount: '0.1', destination_address: 'new-destination' })
  await act(() => updates.setSwapViewMounted(true))
  await act(async () => {
    depositEstimate.resolve({ gas: 0.2, token })
    await rejected
  })
  assert.equal(data.swapBasicData.requested_amount, '0.1')
  assert.equal(data.swapBasicData.destination_address, 'new-destination')
  assert.equal(data.swapBasicData.amountMode, 'manual')
  assert.equal(data.presetRevisionNotice, undefined)
  assert.equal(data.depositGasFloor, undefined)
  assert.deepEqual(state.announced, [])
  assert.deepEqual(state.history, [])
})

test('a superseded preparation cannot release the next preset confirmation', async () => {
  const oldAmount = state.preparation
  let oldRejected
  await act(() => { oldRejected = assert.rejects(updates.createSwap(values, {}), /transfer details changed/i) })
  await setDraft({ amount: '0.7' })
  state.preparation = Promise.withResolvers()
  let currentAttempt
  await act(() => { currentAttempt = updates.createSwap(values, {}) })

  await act(async () => { oldAmount.resolve('0.6'); await oldRejected })
  assert.equal(data.swapBasicData.requested_amount, '0.7')
  assert.equal(data.amountPresetLocked, true)
  assert.equal(updates.canAdjustAmount(), false)
  assert.deepEqual(state.created, [])
  await act(async () => { state.preparation.resolve('0.7'); await currentAttempt })
  assert.deepEqual(state.created.map(request => request.amount), ['0.7'])
  assert.deepEqual(state.announced, ['created'])
})
