import assert from 'node:assert/strict'
import test from 'node:test'
import './esm.mjs'

const { connectStore } = await import('../dist/esm/connect/connectStore.js')

test('the store starts unmounted, notifies on change, and resets on unmount', async () => {
    assert.equal(connectStore.getState().isMounted, false)
    assert.equal(await connectStore.getState().connect(), undefined)

    let notified = 0
    const unsubscribe = connectStore.subscribe(() => { notified++ })
    const wallets = [{ address: '0xabc', providerName: 'evm' }]
    connectStore.set({ wallets, isMounted: true })
    assert.equal(connectStore.getState().wallets, wallets)

    const snapshot = connectStore.getState()
    connectStore.set({ wallets, isMounted: true })
    assert.equal(connectStore.getState(), snapshot)

    connectStore.reset()
    assert.deepEqual(connectStore.getState().wallets, [])
    assert.equal(connectStore.getState().isMounted, false)
    assert.equal(notified, 2)
    unsubscribe()
})
