import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createRequire, registerHooks } from 'node:module'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import test, { after } from 'node:test'
import { connect, createConfig, disconnect, getAccount, http, reconnect } from '@wagmi/core'
import { mainnet, optimism } from 'viem/chains'

const account = '0x0000000000000000000000000000000000000001'
const hash = `0x${'ab'.repeat(32)}`
const session = { sessionScopes: Object.fromEntries([1, 10].map(id => [
    `eip155:${id}`, { accounts: [`eip155:${id}:${account}`], methods: ['eth_sendTransaction'], notifications: [] },
])) }
const requests = []
const cache = new Map([
    ['multichain-transport', 'mwp'],
    ['cache_wallet_getSession', JSON.stringify({ result: session })],
    ['cache_eth_chainId', JSON.stringify('0xa')],
])
let activeSession = true
let unauthorized = true
let openedLink = Promise.withResolvers()
const dapp = Object.assign(new EventEmitter(), {
    state: 'CONNECTED',
    async disconnect() {
        await new Promise(resolve => setImmediate(resolve))
        activeSession = false
        dapp.state = 'DISCONNECTED'
    },
    async connect({ initialPayload }) {
        activeSession = true
        dapp.state = 'CONNECTED'
        await dapp.sendRequest(initialPayload)
    },
    async sendRequest({ data }) {
        if (data.method !== 'eth_accounts') requests.push(data)
        let result = null
        let error
        if (data.method === 'eth_accounts') {
            result = [account]
        } else if (data.method === 'wallet_createSession') {
            unauthorized = false
            result = session
        } else if (data.method === 'wallet_invokeMethod') {
            assert.equal(data.params.request.method, 'eth_sendTransaction')
            if (unauthorized) error = { code: 4100, message: 'Unauthorized' }
            else result = hash
        } else {
            assert.equal(data.method, 'wallet_revokeSession')
        }
        dapp.emit('message', { data: {
            jsonrpc: '2.0', id: data.id, ...(error ? { error } : { result }),
            ...(data.method === 'wallet_createSession' ? { method: 'wallet_sessionChanged', params: session } : {}),
        } })
    },
})

// Keep Connect EVM, the multichain client, and MWP transport real. Replace only
// relay I/O and storage, so cached-session reuse is exercised below connect().
globalThis.__mobileMetaMask = {
    dapp,
    openLink: () => openedLink.resolve(),
    sessions: { list: async () => activeSession ? [{ id: 'restored-session' }] : [] },
    storage: { get: async key => cache.get(key), set: async (key, value) => cache.set(key, value), delete: async key => cache.delete(key) },
}
const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
    platform: 'iPhone',
} })
globalThis.window = Object.assign(new EventTarget(), { navigator, location: new URL('https://layerswap.io') })
const sdkRequire = createRequire(import.meta.resolve('@metamask/connect-evm'))
const multichainPackageUrl = pathToFileURL(sdkRequire.resolve('@metamask/connect-multichain/package.json'))
const multichainUrl = new URL('./dist/browser/es/connect-multichain.mjs', multichainPackageUrl).href
const storeUrl = new URL('./dist/src/store/index.js', multichainPackageUrl).href
const moduleUrl = source => `data:text/javascript,${encodeURIComponent(source)}`
const multichainModule = moduleUrl(`
    export * from ${JSON.stringify(multichainUrl)};
    import { createMultichainClient as create } from ${JSON.stringify(multichainUrl)};
    import { Store } from ${JSON.stringify(storeUrl)};
    export const createMultichainClient = options => create({ ...options,
        analytics: { enabled: false }, storage: new Store(globalThis.__mobileMetaMask.storage),
        mobile: { preferredOpenLink: () => globalThis.__mobileMetaMask.openLink() },
    });
`)
const protocolModule = moduleUrl(`
    export const SessionStore = { create: async () => globalThis.__mobileMetaMask.sessions };
    export const WebSocketTransport = { create: async () => ({}) };
`)
const dappModule = moduleUrl(`export class DappClient { constructor() { return globalThis.__mobileMetaMask.dapp } }`)
const hooks = registerHooks({ resolve(specifier, context, nextResolve) {
    if (specifier === '@metamask/connect-multichain') {
        return { url: multichainModule, shortCircuit: true }
    }
    if (specifier === '@metamask/mobile-wallet-protocol-core') return { url: protocolModule, shortCircuit: true }
    if (specifier === '@metamask/mobile-wallet-protocol-dapp-client') return { url: dappModule, shortCircuit: true }
    if (specifier.startsWith('.') && !extname(specifier)
        && (context.parentURL?.includes('/dist/esm/') || context.parentURL?.includes('/connect-multichain/dist/src/'))) {
        try { return nextResolve(`${specifier}.js`, context) } catch { return nextResolve(`${specifier}/index.js`, context) }
    }
    return nextResolve(specifier, context)
} })
after(() => {
    hooks.deregister()
    delete globalThis.__mobileMetaMask
    delete globalThis.window
    Object.defineProperty(globalThis, 'navigator', navigatorDescriptor)
})

test('mobile recovery requests a new grant without revoking a manually reconnected session', { timeout: 5000 }, async t => {
    const { metaMaskConnect } = await import('../dist/esm/connectors/metaMaskConnect.js')
    const { createEVMTransferProvider } = await import('../dist/esm/transferProvider/createEVMTransferProvider.js')
    const { normalizeWalletErrorCode } = await import('@layerswap/wallet-core/errors')
    const config = createConfig({
        chains: [mainnet, optimism], storage: null, multiInjectedProviderDiscovery: false,
        connectors: [metaMaskConnect({ dapp: { name: 'Layerswap', url: 'https://layerswap.io', iconUrl: 'https://layerswap.io/icon.png' } })],
        transports: { 1: http(), 10: http() },
    })
    const connector = config.connectors[0]
    await reconnect(config)
    assert.equal(getAccount(config).chainId, 10)
    const provider = createEVMTransferProvider(config, () => true, async () => ({
        to: account, account, chainId: 10, value: 0n, gas: 21000n,
    }))
    const params = { network: { chain_id: '10' }, selectedWallet: {
        address: account, internalId: 'metaMaskSDK', metadata: { evmConnectorUid: connector.uid },
    } }
    for (const recovery of ['retry', 'manual reconnect']) {
        await t.test(recovery, async () => {
            const firstRequest = requests.length
            unauthorized = true
            openedLink = Promise.withResolvers()
            await assert.rejects(provider.executeTransfer(params), error => normalizeWalletErrorCode(error) === 'unauthorized')
            await openedLink.promise
            if (recovery === 'retry') {
                await assert.rejects(provider.executeTransfer(params), error => normalizeWalletErrorCode(error) === 'wallet_disconnected')
            } else {
                await disconnect(config, { connector })
            }
            assert.equal(getAccount(config).status, 'disconnected')
            assert.deepEqual(await connector.getAccounts(), [])
            assert.equal(cache.has('cache_wallet_getSession'), false)
            await reconnect(config)
            assert.equal(getAccount(config).status, 'disconnected')

            await connect(config, { connector, chainId: 10 })
            openedLink = Promise.withResolvers()
            assert.equal(await provider.executeTransfer(params), hash)
            await openedLink.promise
            assert.deepEqual(requests.slice(firstRequest).map(request => request.method), [
                'wallet_invokeMethod', 'wallet_revokeSession', 'wallet_createSession', 'wallet_invokeMethod',
            ])
        })
    }
})
