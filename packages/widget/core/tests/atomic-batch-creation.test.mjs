import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { SWRConfig } from 'swr'
import * as widgetTypes from '@layerswap/widget-types'
import { createSwapContext } from './helpers/swap-context.mjs'
import { createTestDom } from './helpers/dom.mjs'
import { loadSource } from './helpers/source.mjs'
import fixture from './fixtures/atomic-batch.json' with { type: 'json' }
import * as gaslessHelpers from '../dist/esm/helpers/gasless.js'

const dom = createTestDom('localStorage')
after(dom.cleanup)

const store = state => Object.assign(selector => selector(state), { getState: () => state })

const storedCapabilities = (atomic, chainId = Number(fixture.network.chain_id)) =>
    ({ capabilities: { [fixture.account.toLowerCase()]: { [chainId]: { atomic, alternateGasFees: false } } } })

async function setup(t, {
    capability = async () => 'supported',
    stored,
    gasless = false,
    native = false,
    depositAddress = false,
    existing = false,
    discover = false,
    provider = '0X',
} = {}) {
    let update, state
    let wallet = {
        id: 'Selected', providerName: 'EVM', address: fixture.account, addresses: [fixture.account],
        asSourceSupportedNetworks: [fixture.network.name], chainId: 42161, isActive: true,
        metadata: stored ? storedCapabilities(stored) : undefined,
    }
    const requests = [], checks = []
    const resolvers = { resolverService: { getTransferResolver: () => ({ getAtomicBatchProvider: () => ({
        getCapabilities: async ctx => { checks.push(ctx); return capability(ctx) },
    }) }) } }
    const swapSnapshot = { data: { swap: { ...fixture.swap, id: 'capability-discovery-swap',
        status: 'completed', transactions: [], use_deposit_address: false } } }
    const preferences = { gaslessEnabled: gasless }
    const network = fixture.network
    const settings = { sourceRoutes: [], destinationRoutes: [], networks: [network] }
    const token = { ...fixture.token, contract: native ? null : fixture.token.contract,
        supports_gasless_deposit: true, gasless_standard: 'eip3009' }
    const values = { from: network, to: network, fromAsset: token, toAsset: { symbol: 'AAVE' },
        destination_address: fixture.account, amount: '1', depositMethod: depositAddress ? 'deposit_address' : 'wallet' }
    const capabilityHook = loadSource('hooks/useAtomicBatchCapability.ts', {
        '@/helpers/walletCapabilities': loadSource('helpers/walletCapabilities.ts', {
            '@layerswap/widget-types': widgetTypes,
        }),
    })
    const context = createSwapContext({
        Client: class {
            CreateSwapAsync = async data => { requests.push(data); return { data: { swap: { id: 'created' }, quote: {} } } }
            GetDepositActionsAsync = async () => ({ data: [fixture.actions.zero_allowance] })
        },
        getSwapId: () => existing ? swapSnapshot.data.swap.id : undefined, getAccount: () => wallet,
        overrides: {
            ...(discover ? { '@/hooks/useAtomicBatchCapability': capabilityHook } : {}),
            '@/hooks/useWallet': { default: () => ({ wallets: [wallet] }) },
            './settings': { useInitialSettings: () => ({ swapId: existing ? swapSnapshot.data.swap.id : undefined }), useSettingsState: () => settings },
            '@/helpers/atomicBatch': loadSource('helpers/atomicBatch.ts'),
            '@/helpers/gasless': gaslessHelpers,
            '@/helpers/swapFlow': loadSource('helpers/swapFlow.ts'),
            '@/stores/contractAddressStore': { useContractAddressStore: () => ({ checkContractStatus: async () => ({ sourceIsContract: false }) }) },
            '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore: store(preferences) },
            '@/lib/extendedRoutes/registry': { resolveExtendedRoutePlan: () => undefined },
            '@/lib/resolvers/resolverService': resolvers,
            '@/hooks/useFee': { transformSwapDataToQuoteArgs: () => undefined, useQuoteData: () => ({ quote: {
                quote: { source_network: values.from, source_token: values.fromAsset,
                    destination_network: values.to, destination_token: values.toAsset,
                    path: [{ provider, order: 0 }] },
            } }) },
            '@/hooks/useSwapPolling': { useSwapPolling: id => ({ data: id ? swapSnapshot : undefined }) },
            '@/lib/swapLifecycle': { lifecycleContextFromForm: () => ({}) },
            '@/lib/swapCreation': { createSwapAttempt: async prepare => (await (await prepare()).request()).data },
            '@layerswap/utils': { KnownInternalNames: { Networks: {} } },
        },
    })
    function Read() {
        update = context.useSwapDataUpdate()
        state = context.useSwapDataState()
        return null
    }
    const root = createRoot(dom.container)
    t.after(() => act(() => root.unmount()))
    const swrConfig = { provider: () => new Map(), dedupingInterval: 2000 }
    const render = () => act(async () => root.render(createElement(SWRConfig, { value: swrConfig },
        createElement(context.SwapDataProvider, null, createElement(Read)))))
    await render()
    await act(async () => update.setSubmitedFormValues(values))
    return {
        requests, checks, values, preferences,
        get update() { return update },
        get state() { return state },
        async changeWallet(changes) {
            wallet = { ...wallet, ...changes }
            await render()
        },
    }
}

for (const capability of ['supported', 'ready', 'unsupported']) {
    test(`creation opts in only for ${capability} capability`, async t => {
        const h = await setup(t, { capability: async () => capability })
        await act(async () => { await h.update.createSwap(h.values, {}) })
        assert.equal(h.checks.length, 1)
        assert.equal(h.requests[0].use_atomic_batch, capability === 'supported' ? true : undefined)
        assert.equal(h.requests[0].use_gasless, false)
        assert.equal(h.requests[0].use_frontend_swap, true)
    })
}

for (const [capability, kind, label] of [
    ['supported', 'atomic-batch', 'Approve and swap'],
    ['ready', 'frontend-swap', 'Sign to swap'],
    ['unsupported', 'frontend-swap', 'Sign to swap'],
]) {
    test(`a draft respects the wallet batching status "${capability}"`, async t => {
        const h = await setup(t, { discover: true, stored: capability, capability: async () => capability })
        assert.equal(h.state.flow.kind, kind)
        assert.equal(h.state.flow.actionButtonText, label)
        assert.equal(h.state.flow.compactQuote, false)
        await h.changeWallet({})
        await act(async () => h.update.setSubmitedFormValues({ ...h.values, amount: '2' }))
        assert.equal(h.checks.length, 0, 'drafts never query the wallet')
        assert.equal(h.requests.length, 0, 'reviewing the draft never creates a swap')
        await act(async () => { await h.update.createSwap(h.values, {}) })
        assert.equal(h.checks.length, 1, 'creation rechecks the wallet')
        assert.equal(h.requests.length, 1)
        assert.equal(h.requests[0].use_atomic_batch, capability === 'supported' ? true : undefined)
    })
}

for (const mode of ['native', 'gasless', 'depositAddress', 'bridge']) {
    test(`${mode} drafts do not use batching support in the swap context`, async t => {
        const h = await setup(t, { discover: true, stored: 'supported', [mode]: true, provider: mode === 'bridge' ? 'ACROSS' : '0X' })
        assert.equal(h.checks.length, 0)
        assert.equal(h.requests.length, 0)
        assert.notEqual(h.state.flow.kind, 'atomic-batch')
        if (mode === 'bridge') {
            assert.equal(h.state.flow.actionButtonText, 'Send from wallet')
        }
    })
}

test('support reported for one account does not label another account', async t => {
    const h = await setup(t, { discover: true, stored: 'supported' })
    assert.equal(h.state.flow.actionButtonText, 'Approve and swap')
    await h.changeWallet({ address: `0x${'4'.repeat(40)}`, addresses: [`0x${'4'.repeat(40)}`] })
    assert.equal(h.state.flow.actionButtonText, 'Sign to swap')
    assert.equal(h.checks.length, 0)
})

test('only the source chain or the all-chains entry decides draft support', async t => {
    const h = await setup(t, { discover: true })
    await h.changeWallet({ metadata: storedCapabilities('supported', 1) })
    assert.equal(h.state.flow.actionButtonText, 'Sign to swap')
    await h.changeWallet({ metadata: storedCapabilities('supported', 0) })
    assert.equal(h.state.flow.actionButtonText, 'Approve and swap')
    assert.equal(h.checks.length, 0)
})

test('a new connection without reported support falls back to the standard flow', async t => {
    const h = await setup(t, { discover: true, stored: 'supported' })
    assert.equal(h.state.flow.actionButtonText, 'Approve and swap')
    await h.changeWallet({ metadata: { connectorId: 'selected', connectorUid: 'new-connection' } })
    assert.equal(h.state.flow.actionButtonText, 'Sign to swap')
    assert.equal(h.checks.length, 0)
})

for (const mode of ['native', 'gasless', 'depositAddress']) {
    test(`${mode} creation omits the atomic flag`, async t => {
        const h = await setup(t, { [mode]: true })
        await act(async () => { await h.update.createSwap(h.values, {}) })
        assert.equal(h.checks.length, 0)
        assert.equal(h.requests[0].use_atomic_batch, undefined)
    })
}

for (const change of ['account', 'chain', 'mode', 'away-and-back']) {
    test(`stale ${change} change aborts creation before the API request`, async t => {
        const capability = Promise.withResolvers()
        const h = await setup(t, { capability: () => capability.promise })
        let pending
        await act(async () => { pending = h.update.createSwap(h.values, {}) })
        assert.equal(h.checks.length, 1)
        if (change === 'account') {
            const address = `0x${'4'.repeat(40)}`
            await h.changeWallet({ address, addresses: [address] })
        } else if (change === 'chain') {
            await h.changeWallet({ chainId: 1 })
        } else if (change === 'mode') {
            h.preferences.gaslessEnabled = true
        } else if (change === 'away-and-back') {
            await h.changeWallet({ chainId: 1 })
            await h.changeWallet({ chainId: 42161 })
        }
        capability.resolve('supported')
        await assert.rejects(pending, /changed/)
        assert.equal(h.requests.length, 0)
    })
}

test('switching source routes refreshes creation with stable wallet, account and settings references', async t => {
    const h = await setup(t)
    const nextNetwork = { ...fixture.network, name: 'BASE_MAINNET', chain_id: '8453' }
    await h.changeWallet({ chainId: 8453, asSourceSupportedNetworks: [fixture.network.name, nextNetwork.name] })
    const previousCreate = h.update.createSwap
    const values = { ...h.values, from: nextNetwork }
    await act(async () => h.update.setSubmitedFormValues(values))
    assert.notEqual(h.update.createSwap, previousCreate)
    await act(async () => { await h.update.createSwap(values, {}) })
    assert.equal(h.requests.length, 1)
    assert.equal(h.requests[0].source_network, nextNetwork.name)
    assert.equal(h.requests[0].use_atomic_batch, true)
})

test('existing and completed swaps never rediscover capabilities after wallet changes', async t => {
    const h = await setup(t, { existing: true, discover: true, stored: 'supported' })
    assert.equal(h.state.swapId, 'capability-discovery-swap')
    assert.equal(h.checks.length, 0)
    await h.changeWallet({ chainId: 1 })
    await h.changeWallet({ address: `0x${'4'.repeat(40)}`, addresses: [`0x${'4'.repeat(40)}`] })
    assert.equal(h.checks.length, 0, 'backend observation must not cause new wallet requests')
    await act(async () => h.update.setSwapId(undefined))
    assert.equal(h.checks.length, 0, 'returning to a draft reads stored support without a wallet request')
    assert.equal(h.requests.length, 0)
})
