import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { StrictMode, act, createElement, Fragment } from 'react'
import { JSDOM } from 'jsdom'
import './esm.mjs'

const dom = new JSDOM('<!doctype html><html><body></body></html>')
const previous = Object.getOwnPropertyDescriptors(globalThis)
const globals = { window: dom.window, document: dom.window.document, IS_REACT_ACT_ENVIRONMENT: true }
for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
}
const consoleError = console.error
console.error = () => { }
const { createRoot } = await import('react-dom/client')
const { connectStore, useConnectOwnership } = await import('../dist/esm/connect/connectStore.js')
after(() => {
    console.error = consoleError
    dom.window.close()
    for (const key of Object.keys(globals)) {
        if (previous[key]) Object.defineProperty(globalThis, key, previous[key])
        else delete globalThis[key]
    }
})

const owns = {}
const Probe = ({ id }) => { owns[id] = useConnectOwnership(); return null }

async function mount(element) {
    const root = createRoot(document.createElement('div'))
    await act(() => root.render(element))
    return () => act(() => root.unmount())
}

test('a duplicate never renders, and only the owner resets the store; a later mount can own', async () => {
    const unmountOwner = await mount(createElement(Probe, { id: 'owner' }))
    const unmountDuplicate = await mount(createElement(Probe, { id: 'duplicate' }))
    assert.equal(owns.owner, true)
    assert.equal(owns.duplicate, false)

    connectStore.set({ isMounted: true })
    await unmountDuplicate()
    assert.equal(connectStore.getState().isMounted, true)

    await unmountOwner()
    assert.equal(connectStore.getState().isMounted, false)

    const unmountNext = await mount(createElement(Probe, { id: 'next' }))
    assert.equal(owns.next, true)
    await unmountNext()
})

test('exactly one of two Strict Mode instances owns the slot', async () => {
    const unmount = await mount(createElement(Fragment, null,
        createElement(StrictMode, null, createElement(Probe, { id: 'a' })),
        createElement(StrictMode, null, createElement(Probe, { id: 'b' })),
    ))
    assert.equal([owns.a, owns.b].filter(Boolean).length, 1)
    await unmount()
})
