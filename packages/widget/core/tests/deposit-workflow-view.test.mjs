import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'
import { act, createElement } from 'react'
import fixtures from './fixtures/atomic-batch.json' with { type: 'json' }
import { createTestDom } from './helpers/dom.mjs'

const dom = createTestDom('navigator', 'HTMLElement', 'Element', 'SVGElement')
const { container } = dom
window.matchMedia = () => ({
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

after(() => {
    hooks.deregister()
    dom.cleanup()
})

function createRenderer(t, Component) {
    const root = createRoot(container)
    t.after(() => act(() => root.unmount()))
    return props => act(() => root.render(createElement(Component, props)))
}

const transaction = { kind: 'atomic-batch' }
const destinationToken = { asset: 'USDT', decimals: 6 }
const bridge = { ...fixtures.swap, destination_network: { name: 'STARKNET_MAINNET' }, destination_token: destinationToken }
const quote = { destination_token: destinationToken, receive_amount: 1.241427 }

function publicationHistory(name, status) {
    return fixtures.deposit_actions[name].map(({ step }) => ({
        step,
        status: step === 'approve' ? 'completed' : status,
    }))
}

for (const [plan, depositActions] of [
    ['an approval batch', [fixtures.actions.zero_allowance]],
    ['a single wallet call', [fixtures.actions.sufficient_allowance]],
    ['a publication', fixtures.deposit_actions.sufficient_allowance],
    ['restored approval history', publicationHistory('zero_allowance', 'pending')],
]) {
    test(`Arbitrum to Starknet shows transfer wording with ${plan}`, () => {
        const flow = resolveSwapFlow({ swapData: bridge, depositActions, quote, transaction })
        const progress = getWalletProgress({ flow, quote, depositActions, loading: true, walletExecutionStarted: true })
        assert.equal(progress.title, 'Transfer in progress')
        assert.deepEqual(progress.steps.map(step => step.name), ['Send from wallet', 'Receive 1.241427 USDT'])
        assert.doesNotMatch(progress.announcement, /swap/i)
    })
}

test('bridge announcements stay mounted from wallet confirmation through transfer completion', async t => {
    const render = createRenderer(t, ProgressPanelSurface)
    const input = { type: 'input', status: 'completed', confirmations: 1, max_confirmations: 1 }
    const output = { type: 'output', status: 'completed', transaction_hash: '0xoutput', amount: quote.receive_amount }
    const history = publicationHistory('zero_allowance', 'completed')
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
        const flow = resolveSwapFlow({ swapData: bridge, depositActions, quote, resolved, transaction })
        const data = getProcessingProgress({ flow, swapBasicData: bridge, swapDetails, resolved, depositActions, quote })
        await render({ data })

        const announcement = container.querySelector('[aria-live="polite"]')
        assert.ok(announcement, resolved.phase)
        liveRegion ??= announcement
        assert.equal(announcement, liveRegion, resolved.phase)
        assert.match(announcement.textContent, expected, resolved.phase)
    }
})

const swapProps = {
    flow: resolveSwapFlow({ swapData: fixtures.swap, transaction }),
    destinationToken,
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

for (const [name, label] of [
    ['zero_allowance', 'Approve and swap'],
    ['allowance_reset', 'Approve and swap'],
    ['sufficient_allowance', 'Confirm swap'],
]) {
    test(`${name} keeps two timeline steps when the backend replaces calls with status placeholders`, async t => {
        const render = createRenderer(t, DepositWorkflowView)
        await render({ ...swapProps, actions: [fixtures.actions[name]], loading: true })
        assert.deepEqual(names(), [label, 'Receive 2.660824 USDT'])

        await render({ ...swapProps, actions: publicationHistory(name, 'pending'), processing })
        assert.deepEqual(names(), [label, 'Receive 2.660824 USDT'])
        assert.ok(rows()[0].querySelector('.animate-spin'))
        assert.match(rows()[0].textContent, /Confirming transaction/)

        await render({ ...swapProps, actions: publicationHistory(name, 'completed'), completed })
        assert.deepEqual(names(), [label, 'Received 2.660824 USDT'])
        assert.equal(container.querySelectorAll('[aria-label="Progress"] .lucide-check').length, 2)
        assert.equal(container.querySelectorAll('.animate-spin').length, 0)
        assert.equal(rows()[0].querySelector('a'), null)
        assert.equal(rows()[1].querySelector('a').getAttribute('href'), completed.explorerUrl)
        assert.match(container.textContent, /Transfer complete/)
    })
}
