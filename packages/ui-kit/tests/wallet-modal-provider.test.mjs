import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { act, createElement } from 'react'
import { JSDOM } from 'jsdom'
import './esm.mjs'

const dom = new JSDOM('<!doctype html><html><body></body></html>')
const previous = Object.getOwnPropertyDescriptors(globalThis)
const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true }
for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
}
const { createRoot } = await import('react-dom/client')
const { connectModalStore } = await import('@layerswap/wallet-core')
const { WalletModalProvider, useConnectModal } = await import('../dist/esm/wallet-modal/WalletModalProvider.js')
after(() => {
    dom.window.close()
    for (const key of Object.keys(globals)) {
        if (previous[key]) Object.defineProperty(globalThis, key, previous[key])
        else delete globalThis[key]
    }
})

test('connect opens the flow for wallet adapters and resolves with the finished wallet', async () => {
    let flow
    const Capture = () => { flow = useConnectModal(); return null }
    const root = createRoot(document.createElement('div'))
    await act(() => root.render(createElement(WalletModalProvider, null, createElement(Capture))))

    let pending
    await act(async () => { pending = flow.connect() })
    assert.equal(flow.open, true)
    assert.equal(connectModalStore.getSnapshot().isWalletModalOpen, true)

    const wallet = { address: '0xabc', providerName: 'evm' }
    await act(async () => flow.onFinish(wallet))
    assert.equal(await pending, wallet)
    assert.equal(flow.open, false)
    assert.equal(connectModalStore.getSnapshot().isWalletModalOpen, false)

    await act(() => root.unmount())
})

test('a superseded or unmounted connect settles with undefined and clears the open flag', async () => {
    let flow
    const Capture = () => { flow = useConnectModal(); return null }
    const root = createRoot(document.createElement('div'))
    await act(() => root.render(createElement(WalletModalProvider, null, createElement(Capture))))

    let first, second
    await act(async () => { first = flow.connect() })
    await act(async () => { second = flow.connect() })
    assert.equal(await first, undefined)

    await act(() => root.unmount())
    assert.equal(await second, undefined)
    assert.equal(connectModalStore.getSnapshot().isWalletModalOpen, false)
})

test('back stops prompt setup, and a new attempt or closing invalidates completion', async () => {
    let flow
    const Capture = () => { flow = useConnectModal(); return null }
    const root = createRoot(document.createElement('div'))
    await act(() => root.render(createElement(WalletModalProvider, null, createElement(Capture))))

    await act(async () => { void flow.connect() })
    let attempt = flow.beginAttempt()
    assert.equal(flow.isCurrentAttempt(attempt), true)
    assert.equal(flow.isCurrentAttempt(flow.beginAttempt()), true)
    assert.equal(flow.isCurrentAttempt(attempt), false)
    assert.equal(flow.isLatestAttempt(attempt), false)

    attempt = flow.beginAttempt()
    await act(async () => flow.goBack())
    assert.equal(flow.isCurrentAttempt(attempt), false)
    assert.equal(flow.isLatestAttempt(attempt), true)

    const newerAttempt = flow.beginAttempt()
    assert.equal(flow.isLatestAttempt(attempt), false)
    await act(async () => { void flow.connect() })
    assert.equal(flow.isLatestAttempt(newerAttempt), false)

    attempt = flow.beginAttempt()
    await act(async () => flow.cancel())
    assert.equal(flow.isLatestAttempt(attempt), false)

    attempt = flow.beginAttempt()
    await act(() => root.unmount())
    assert.equal(flow.isLatestAttempt(attempt), false)
})
