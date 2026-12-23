import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'

const dom = new JSDOM('<div id="root"></div>', { url: 'https://widget.example' })
const previous = Object.getOwnPropertyDescriptors(globalThis)
const surfaces = {
    window: dom.window,
    document: dom.window.document,
    navigator: dom.window.navigator,
    HTMLElement: dom.window.HTMLElement,
    Element: dom.window.Element,
    SVGElement: dom.window.SVGElement,
    IS_REACT_ACT_ENVIRONMENT: true,
}
for (const [key, value] of Object.entries(surfaces)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
}
dom.window.matchMedia = () => ({
    matches: true,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
})
const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/dist/esm/')) {
            const file = new URL(`${specifier}.js`, context.parentURL)
            return nextResolve(existsSync(file) ? `${specifier}.js` : `${specifier}/index.js`, context)
        }
        return nextResolve(specifier, context)
    },
})
const { createRoot } = await import('react-dom/client')
const { DepositWorkflowView } = await import('../dist/esm/components/Pages/Swap/Withdraw/Presentation/DepositWorkflowView.js')
const { getProcessingProgress } = await import('../dist/esm/components/Pages/Swap/Withdraw/Presentation/ProcessingView.js')
const { ProgressPanelSurface } = await import('../dist/esm/components/Pages/Swap/Withdraw/Presentation/ProgressPanelView.js')
const { getWalletProgress } = await import('../dist/esm/components/Pages/Swap/Withdraw/Presentation/walletProgress.js')
const { resolveSwapFlow } = await import('../dist/esm/components/utils/resolveSwapFlow.js')
const { resolveSwapPhase } = await import('../dist/esm/components/utils/resolveSwapPhase.js')
const { ProgressStatus } = await import('../dist/esm/components/Pages/Swap/Withdraw/Processing/types.js')
const fixtures = JSON.parse(readFileSync(new URL('./fixtures/atomic-batch.json', import.meta.url)))
const container = document.getElementById('root')
const props = {
    flow: resolveSwapFlow({ swapData: fixtures.swap, transaction: { kind: 'atomic-batch' } }),
    destinationToken: { asset: 'USDT', decimals: 6 },
    receiveAmount: 2.660824,
}
const rows = () => [...container.querySelectorAll('[aria-label="Progress"] li')]
const names = () => rows().map(row => row.querySelector('.font-medium').textContent)
const processing = {
    inputStatus: ProgressStatus.Current,
    outputStatus: ProgressStatus.Upcoming,
    inputDescription: 'Confirming transaction',
}
const completed = { completionTime: null, explorerUrl: 'https://basescan.org/tx/receipt' }

after(() => {
    hooks.deregister()
    dom.window.close()
    for (const key of Object.keys(surfaces)) {
        if (previous[key]) Object.defineProperty(globalThis, key, previous[key])
        else delete globalThis[key]
    }
})

const swapData = { ...fixtures.swap, destination_network: { name: 'STARKNET_MAINNET' }, destination_token: props.destinationToken }
const quote = { destination_token: props.destinationToken, receive_amount: 1.241427 }

test('Arbitrum to Starknet shows transfer copy for the wallet request and restored approval history', () => {
    for (const depositActions of [
        [fixtures.actions.zero_allowance],
        [fixtures.actions.sufficient_allowance],
        fixtures.deposit_actions.sufficient_allowance,
        [{ step: 'approve', status: 'completed' }, { step: 'publish', status: 'pending' }],
    ]) {
        const flow = resolveSwapFlow({ swapData, depositActions, quote, transaction: { kind: 'atomic-batch' } })
        const progress = getWalletProgress({ flow, quote, depositActions, loading: true, walletExecutionStarted: true })
        assert.equal(progress.title, 'Transfer in progress')
        assert.deepEqual(progress.steps.map(step => step.name), ['Send from wallet', 'Receive 1.241427 USDT'])
        assert.doesNotMatch(progress.announcement, /swap/i)
    }
})

test('bridge announcements stay mounted from wallet confirmation through transfer completion', async t => {
    const root = createRoot(container)
    t.after(() => act(() => root.unmount()))
    const input = { type: 'input', status: 'completed', confirmations: 1, max_confirmations: 1 }
    const output = { type: 'output', status: 'completed', transaction_hash: '0xoutput', amount: quote.receive_amount }
    const history = [{ step: 'approve', status: 'completed' }, { step: 'publish', status: 'completed' }]
    let liveRegion
    for (const [status, transactions, expected] of [
        ['user_transfer_pending', [], /Send from wallet/],
        ['user_transfer_pending', [{ ...input, confirmations: 0 }], /Processing your deposit/],
        ['ls_transfer_pending', [input], /Sending USDT to your address/],
        ['completed', [input, output], /Transfer complete/],
    ]) {
        const swapDetails = { status, transactions }
        const resolved = resolveSwapPhase({ swapDetails })
        const depositActions = transactions.length ? history : [fixtures.actions.zero_allowance]
        const flow = resolveSwapFlow({ swapData, depositActions, quote, resolved, transaction: { kind: 'atomic-batch' } })
        const data = getProcessingProgress({ flow, swapBasicData: swapData, swapDetails, resolved, depositActions, quote })
        await act(() => root.render(createElement(ProgressPanelSurface, { data })))
        const announcement = container.querySelector('[aria-live="polite"]')
        assert.ok(announcement, resolved.phase)
        liveRegion ??= announcement
        assert.equal(announcement, liveRegion)
        assert.match(announcement.textContent, expected)
    }
})

for (const name of ['zero_allowance', 'allowance_reset', 'sufficient_allowance']) {
    test(`${name} keeps two timeline steps when the backend replaces calls with status placeholders`, async () => {
        const root = createRoot(container)
        const label = name === 'sufficient_allowance' ? 'Confirm swap' : 'Approve and swap'
        const rawActions = fixtures.deposit_actions[name]
        const placeholders = status => rawActions.map(action => ({
            step: action.step,
            status: action.step === 'approve' ? 'completed' : status,
        }))
        try {
            await act(() => root.render(createElement(DepositWorkflowView, {
                ...props, actions: [fixtures.actions[name]], loading: true,
            })))
            assert.deepEqual(names(), [label, 'Receive 2.660824 USDT'])

            await act(() => root.render(createElement(DepositWorkflowView, {
                ...props, actions: placeholders('pending'), processing,
            })))
            assert.deepEqual(names(), [label, 'Receive 2.660824 USDT'])
            assert.ok(rows()[0].querySelector('.animate-spin'))
            assert.match(rows()[0].textContent, /Confirming transaction/)

            await act(() => root.render(createElement(DepositWorkflowView, {
                ...props, actions: placeholders('completed'), completed,
            })))
            assert.deepEqual(names(), [label, 'Received 2.660824 USDT'])
            assert.equal(container.querySelectorAll('[aria-label="Progress"] .lucide-check').length, 2)
            assert.equal(container.querySelectorAll('.animate-spin').length, 0)
            assert.equal(rows()[0].querySelector('a'), null)
            assert.equal(rows()[1].querySelector('a').getAttribute('href'), completed.explorerUrl)
            assert.match(container.textContent, /Transfer complete/)
        } finally { await act(() => root.unmount()) }
    })
}
