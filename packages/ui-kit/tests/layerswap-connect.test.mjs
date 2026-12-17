import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { act, createElement, createRef, useState } from 'react'
import { JSDOM } from 'jsdom'
import './esm.mjs'

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    pretendToBeVisual: true,
    url: 'http://localhost/',
})
const { window } = dom
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
class Observer {
    observe() {}
    unobserve() {}
    disconnect() {}
}
const globals = {
    window,
    document: window.document,
    navigator: window.navigator,
    localStorage: window.localStorage,
    HTMLElement: window.HTMLElement,
    HTMLInputElement: window.HTMLInputElement,
    Element: window.Element,
    Node: window.Node,
    NodeFilter: window.NodeFilter,
    Event: window.Event,
    CustomEvent: window.CustomEvent,
    MutationObserver: window.MutationObserver,
    getComputedStyle: window.getComputedStyle.bind(window),
    ResizeObserver: Observer,
    IntersectionObserver: Observer,
    requestAnimationFrame: window.requestAnimationFrame.bind(window),
    cancelAnimationFrame: window.cancelAnimationFrame.bind(window),
    IS_REACT_ACT_ENVIRONMENT: true,
}
const previous = Object.getOwnPropertyDescriptors(globalThis)
for (const [key, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
}
after(() => {
    dom.window.close()
    for (const key of Object.keys(globals)) {
        if (previous[key]) Object.defineProperty(globalThis, key, previous[key])
        else delete globalThis[key]
    }
})

const { createRoot } = await import('react-dom/client')
const { connectModalStore, createMemoizedConnectionStore } = await import('@layerswap/wallet-core')
const { LayerswapConnect, useLayerswapConnect } = await import('../dist/esm/index.js')
const { TRANSITIONS: drawerTransitions } = await import('../dist/esm/modal/vaul-drawer/vaul/constants.js')

const CHAIN = {
    name: 'ETHEREUM_MAINNET',
    display_name: 'Ethereum',
    chain_id: '1',
    type: 'evm',
    node_url: 'https://rpc.example',
    transaction_explorer_template: '',
    account_explorer_template: '',
}
const connectors = ['Wallet A', 'Wallet B'].map(name => ({
    id: name,
    name,
    providerName: 'EVM',
    type: 'injected',
}))

function walletProvider({
    name = 'EVM',
    hideFromList = false,
    onNetworks = () => {},
    connectWallet,
    availableConnectors = [],
    connectedWallets = [],
} = {}) {
    const id = name.toLowerCase()
    return {
        id,
        createConnection({ networks }) {
            let chains = networks
            return createMemoizedConnectionStore({
                computeInputs: () => ({ chains }),
                buildSnapshot: ({ chains }) => {
                    onNetworks(chains)
                    return {
                        id,
                        name,
                        hideFromList,
                        ready: true,
                        availableConnectors,
                        connectWallet,
                        connectedWallets,
                        withdrawalSupportedNetworks: chains.map(chain => chain.name),
                    }
                },
                onUpdateProps: ({ networks }) => { chains = networks },
            })
        },
    }
}

async function mount(t, element) {
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    const unmount = async () => {
        if (!container.isConnected) return
        await act(async () => {
            root.unmount()
            // Radix restores focus on a timer after unmounting its focus scope.
            await new Promise(resolve => setTimeout(resolve, 0))
        })
        container.remove()
    }
    t.after(unmount)
    await act(async () => root.render(element))
    return unmount
}

async function clickButton(label) {
    const button = [...document.querySelectorAll('button')].find(element =>
        element.getAttribute('aria-label') === label || element.textContent.trim().startsWith(label),
    )
    assert.ok(button, `Missing button: ${label}`)
    await act(async () => { button.click() })
}

function trackConnection(actions) {
    const result = { settled: false, wallet: undefined }
    void actions.connect().then(wallet => {
        result.settled = true
        result.wallet = wallet
    })
    return result
}

test('the filter appears only for multiple visible providers', async t => {
    const evm = walletProvider({ availableConnectors: connectors })
    const hidden = walletProvider({ name: 'Hidden', hideFromList: true })
    const unmount = await mount(t, createElement(LayerswapConnect, {
        mode: 'modal', chains: [CHAIN], walletProviders: [evm, hidden], open: true,
    }))
    const dialog = document.querySelector('[role="dialog"]')
    assert.match(dialog.textContent, /Wallet A/)
    assert.match(dialog.textContent, /Wallet B/)
    assert.equal(dialog.querySelector('button[aria-label="Filter by provider"]'), null)
    await unmount()

    await mount(t, createElement(LayerswapConnect, {
        mode: 'modal', chains: [CHAIN], walletProviders: [evm, walletProvider({ name: 'Other' })], open: true,
    }))
    assert.ok(document.querySelector('button[aria-label="Filter by provider"]'))
})

test('a subscribing host can recreate chains and onOpenChange, and real chain updates reach the provider', async t => {
    const networkReads = []
    const walletProviders = [walletProvider({ onNetworks: chains => networkReads.push(chains[0].node_url) })]
    let renders = 0
    let changeRpc

    function Host() {
        renders++
        useLayerswapConnect()
        const [open, setOpen] = useState(false)
        const [rpc, setRpc] = useState(CHAIN.node_url)
        changeRpc = setRpc
        return createElement(LayerswapConnect, {
            mode: 'modal',
            chains: [{ ...CHAIN, node_url: rpc, startBlock: 1n }],
            walletProviders,
            open,
            onOpenChange: next => setOpen(next),
        })
    }

    await mount(t, createElement(Host))
    await act(async () => changeRpc('https://other-rpc.example'))
    assert.deepEqual(networkReads, ['https://rpc.example', 'https://other-rpc.example'])
    assert.ok(renders < 10, `Unexpected host render count: ${renders}`)
})

test('a controlled connection waits while the host declines and can be cancelled locally', async t => {
    const ref = createRef()
    const requests = []
    const unmount = await mount(t, createElement(LayerswapConnect, {
        ref,
        mode: 'modal',
        chains: [CHAIN],
        walletProviders: [],
        open: false,
        onOpenChange: next => requests.push(next),
    }))

    let request
    await act(async () => { request = trackConnection(ref.current) })
    assert.equal(connectModalStore.getSnapshot().isWalletModalOpen, false)
    assert.equal(request.settled, false)
    await act(async () => ref.current.close())
    assert.deepEqual(request, { settled: true, wallet: undefined })
    assert.deepEqual(requests, [true, false])

    let first
    let second
    await act(async () => { first = trackConnection(ref.current) })
    await act(async () => { second = trackConnection(ref.current) })
    assert.deepEqual(requests, [true, false, true, true])
    assert.deepEqual(first, { settled: true, wallet: undefined })
    assert.equal(second.settled, false)
    await unmount()
    assert.deepEqual(second, { settled: true, wallet: undefined })
})

test('an accepted controlled connection returns the chosen wallet and a host close cancels an active request', async t => {
    const wallet = { id: 'Wallet A', providerName: 'EVM', address: '0xabc' }
    const walletProviders = [walletProvider({ availableConnectors: connectors, connectWallet: async () => wallet })]
    const requests = []
    let actions
    let setVisible

    function Host() {
        actions = useLayerswapConnect()
        const [visible, setOpen] = useState(false)
        setVisible = setOpen
        return createElement(LayerswapConnect, {
            mode: 'modal',
            chains: [CHAIN],
            walletProviders,
            open: visible,
            onOpenChange: next => { requests.push(next); setOpen(next) },
        })
    }

    await mount(t, createElement(Host))
    let result
    await act(async () => { result = trackConnection(actions) })
    assert.equal(actions.isOpen, true)
    await clickButton('Wallet A')
    assert.deepEqual(result, { settled: true, wallet })
    assert.deepEqual(requests, [true, false])
    assert.equal(actions.isOpen, false)

    await act(async () => setVisible(true))
    await act(async () => { result = trackConnection(actions) })
    assert.deepEqual(requests, [true, false])
    assert.equal(result.settled, false)
    await act(async () => setVisible(false))
    assert.deepEqual(result, { settled: true, wallet: undefined })
})

test('a connection requested while a reported close is still pending survives that close', async t => {
    const wallet = { id: 'Wallet A', providerName: 'EVM', address: '0xabc' }
    const walletProviders = [walletProvider({ availableConnectors: connectors, connectWallet: async () => wallet })]
    const requests = []
    let actions
    let reopened

    function Host() {
        actions = useLayerswapConnect()
        const [visible, setOpen] = useState(false)
        return createElement(LayerswapConnect, {
            mode: 'modal',
            chains: [CHAIN],
            walletProviders,
            open: visible,
            onOpenChange: next => {
                requests.push(next)
                setOpen(next)
                if (!next && !reopened) reopened = trackConnection(actions)
            },
        })
    }

    await mount(t, createElement(Host))
    let first
    await act(async () => { first = trackConnection(actions) })
    await clickButton('Wallet A')
    assert.deepEqual(first, { settled: true, wallet })
    assert.deepEqual(requests, [true, false, true])
    assert.equal(reopened.settled, false)
    assert.equal(connectModalStore.getSnapshot().isWalletModalOpen, true)
    assert.equal(actions.isOpen, true)

    await clickButton('Wallet A')
    assert.deepEqual(reopened, { settled: true, wallet })
    assert.deepEqual(requests, [true, false, true, false])
    assert.equal(actions.isOpen, false)
})

test('a mode change closes the surface but keeps a request the host accepts in the same render', async t => {
    const wallet = { id: 'Wallet A', providerName: 'EVM', address: '0xabc' }
    const walletProviders = [walletProvider({ availableConnectors: connectors, connectWallet: async () => wallet })]
    const requests = []
    let actions
    let setVisible
    let setMode

    function Host() {
        actions = useLayerswapConnect()
        const [visible, setOpen] = useState(false)
        const [mode, changeMode] = useState('modal')
        setVisible = setOpen
        setMode = changeMode
        return createElement(LayerswapConnect, {
            mode,
            chains: [CHAIN],
            walletProviders,
            open: visible,
            onOpenChange: next => {
                requests.push(next)
                setOpen(next)
                if (next) changeMode('drawer')
            },
        })
    }

    await mount(t, createElement(Host))
    let result
    await act(async () => { result = trackConnection(actions) })
    assert.equal(result.settled, false)
    assert.equal(connectModalStore.getSnapshot().isWalletModalOpen, true)
    await clickButton('Wallet A')
    assert.deepEqual(result, { settled: true, wallet })
    assert.deepEqual(requests, [true, false])

    await act(async () => setVisible(true))
    await act(async () => setMode('modal'))
    assert.deepEqual(requests, [true, false, false])
    assert.equal(actions.isOpen, false)
})

test('a controlled open at mount shows the account after a lazy provider restores its session', async t => {
    const address = '0x0000000000000000000000000000000000000abc'
    const wallet = { id: 'Wallet A', providerName: 'EVM', address, addresses: [address], isActive: true }
    const { promise, resolve } = Promise.withResolvers()
    const loadProvider = t.mock.fn(() => promise)
    await mount(t, createElement(LayerswapConnect, {
        mode: 'modal',
        chains: [CHAIN],
        walletProviders: [{ id: 'evm', supportedNetworkTypes: [CHAIN.type], hasPersistedSession: () => true, loadProvider }],
        open: true,
    }))

    assert.equal(loadProvider.mock.callCount(), 1)
    assert.equal(document.querySelector('[role="dialog"]'), null)
    await act(async () => resolve(walletProvider({ availableConnectors: connectors, connectedWallets: [wallet] })))

    const dialog = document.querySelector('[role="dialog"]')
    assert.ok(dialog)
    assert.match(dialog.textContent, /Connected wallets/)
    assert.equal(connectModalStore.getSnapshot().isWalletModalOpen, false)
})

test('a controlled open after mount does not wait for a provider that is still loading', async t => {
    let setVisible
    function Host() {
        const [visible, setOpen] = useState(false)
        setVisible = setOpen
        return createElement(LayerswapConnect, {
            mode: 'modal',
            chains: [CHAIN],
            walletProviders: [{ id: 'evm', supportedNetworkTypes: [CHAIN.type], hasPersistedSession: () => true, loadProvider: () => new Promise(() => {}) }],
            open: visible,
            onOpenChange: setOpen,
        })
    }

    await mount(t, createElement(Host))
    await act(async () => setVisible(true))
    assert.ok(document.querySelector('[role="dialog"]'))
})

test('a viewport drawer takes and traps focus, and restores its opener when closed', async t => {
    const outside = document.body.appendChild(document.createElement('button'))
    t.after(() => outside.remove())
    const ref = createRef()
    await mount(t, createElement(LayerswapConnect, { ref, mode: 'drawer', chains: [CHAIN], walletProviders: [] }))

    const trigger = document.querySelector('button[aria-haspopup="dialog"]')
    assert.ok(trigger)
    trigger.focus()
    await act(async () => { trigger.click() })

    const dialog = document.querySelector('[role="dialog"]')
    assert.ok(dialog)
    assert.ok(dialog.contains(document.activeElement))
    assert.ok(document.body.hasAttribute('data-scroll-locked'))
    await act(async () => { outside.focus() })
    assert.ok(dialog.contains(document.activeElement))

    await clickButton('Close modal')
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    assert.equal(document.activeElement, trigger)

    outside.focus()
    await act(async () => { void ref.current.connect() })
    assert.ok(document.querySelector('[role="dialog"]').contains(document.activeElement))
    await clickButton('Close modal')
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    assert.equal(document.activeElement, outside)
})

test('a controlled viewport drawer requests close once when the backdrop is clicked', async t => {
    const requests = []
    await mount(t, createElement(LayerswapConnect, {
        mode: 'drawer',
        chains: [CHAIN],
        walletProviders: [],
        open: true,
        onOpenChange: next => requests.push(next),
    }))

    const backdrop = document.querySelector('[role="dialog"]').previousElementSibling
    assert.ok(backdrop)
    await act(async () => {
        // Radix installs its outside pointer listener after the opening event.
        await new Promise(resolve => setTimeout(resolve, 0))
        backdrop.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true }))
        backdrop.click()
    })
    assert.deepEqual(requests, [false])
    await act(async () => {
        // The drawer resets its snap point after the close transition.
        await new Promise(resolve => setTimeout(resolve, drawerTransitions.DURATION * 1000))
    })
})

test('Back lets an open prompt finish until a newer wallet attempt takes over', async t => {
    const walletA = { id: 'Wallet A', providerName: 'EVM', address: '0xabc' }
    const walletB = { id: 'Wallet B', providerName: 'EVM', address: '0xdef' }
    const prompts = new Map()
    const walletProviders = [walletProvider({
        availableConnectors: connectors,
        connectWallet: ({ connector }) => new Promise(resolve => prompts.set(connector.id, resolve)),
    })]
    const ref = createRef()
    await mount(t, createElement(LayerswapConnect, { ref, mode: 'modal', chains: [CHAIN], walletProviders }))

    let result
    await act(async () => { result = trackConnection(ref.current) })
    await clickButton('Wallet A')
    await clickButton('Back')
    await act(async () => prompts.get('Wallet A')(walletA))
    assert.deepEqual(result, { settled: true, wallet: walletA })
    assert.equal(connectModalStore.getSnapshot().isWalletModalOpen, false)

    await act(async () => { result = trackConnection(ref.current) })
    await clickButton('Wallet A')
    await clickButton('Back')
    await clickButton('Wallet B')
    await act(async () => prompts.get('Wallet A')(walletA))
    assert.equal(result.settled, false)
    await act(async () => prompts.get('Wallet B')(walletB))
    assert.deepEqual(result, { settled: true, wallet: walletB })
})

test('Back cancels prompt setup while wallet providers are loading', async t => {
    const wallet = { id: 'Wallet A', providerName: 'EVM', address: '0xabc' }
    const { promise, resolve } = Promise.withResolvers()
    const connectWallet = t.mock.fn(async () => wallet)
    const lazyProvider = {
        id: 'lazy-evm',
        supportedNetworkTypes: [CHAIN.type],
        hideFromList: true,
        loadProvider: () => promise,
    }
    const walletProviders = [
        walletProvider({ availableConnectors: connectors, connectWallet }),
        lazyProvider,
    ]
    const ref = createRef()
    await mount(t, createElement(LayerswapConnect, { ref, mode: 'modal', chains: [CHAIN], walletProviders }))

    let result
    await act(async () => { result = trackConnection(ref.current) })
    await clickButton('Wallet A')
    assert.equal(connectWallet.mock.callCount(), 0)
    await clickButton('Back')
    await act(async () => resolve({ id: lazyProvider.id }))
    assert.equal(connectWallet.mock.callCount(), 0)
    assert.equal(result.settled, false)

    await clickButton('Wallet A')
    assert.equal(connectWallet.mock.callCount(), 1)
    assert.deepEqual(result, { settled: true, wallet })
})
