import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { EventEmitter } from 'node:events'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'

const providerModule = `data:text/javascript,${encodeURIComponent(`
    export const OPTIONAL_METHODS = []
    export const EthereumProvider = { init: async () => {
        const fixture = globalThis.__walletConnectRestore
        fixture.initializations++
        if (fixture.failInitialization) { fixture.failInitialization = false; throw new Error('restore failed') }
        return fixture.provider
    } }
`)}`
const hooks = registerHooks({ resolve(specifier, context, nextResolve) {
    if (specifier === '@walletconnect/ethereum-provider') return { url: providerModule, shortCircuit: true }
    if (specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/dist/esm/')) {
        try { return nextResolve(`${specifier}.js`, context) } catch { return nextResolve(`${specifier}/index.js`, context) }
    }
    return nextResolve(specifier, context)
} })
after(() => { hooks.deregister(); delete globalThis.__walletConnectRestore })
const { walletConnect } = await import('../dist/esm/connectors/resolveConnectors/walletConnect.js')
const account = `0x${'12'.repeat(20)}`
const makeSession = topic => ({ topic, namespaces: { eip155: { accounts: [`eip155:1:${account}`] } }, peer: { metadata: { name: 'Test' } } })

function fixture({ missingKey = false } = {}) {
    const sessions = new Map(['broken', 'unrelated'].map(topic => [topic, makeSession(topic)]))
    const keys = new Set(missingKey ? ['unrelated'] : ['broken', 'unrelated'])
    const f = { initializations: 0, connects: 0, disconnects: 0, unsubscribed: [], emitted: [], failInitialization: false }
    const client = Object.assign(new EventEmitter(), {
        session: {
            get keys() { return [...sessions.keys()] },
            getAll: () => [...sessions.values()],
            delete: async topic => { sessions.delete(topic) },
        },
        core: { crypto: { hasKeys: topic => keys.has(topic) },
            relayer: { unsubscribe: async topic => { f.unsubscribed.push(topic) } } },
    })
    const provider = Object.assign(new EventEmitter(), {
        signer: { client }, session: sessions.get('broken'), accounts: [account], chainId: 1,
        async enable() { return this.accounts },
        async connect() {
            f.connects++
            this.session = makeSession(`new-${f.connects}`)
            sessions.set(this.session.topic, this.session)
            keys.add(this.session.topic)
            this.emit('connect', { chainId: '0x1' })
        },
        async disconnect() { f.disconnects++; if (f.disconnectError) throw f.disconnectError; this.session = undefined },
    })
    provider.events = provider
    f.provider = provider
    f.sessions = sessions
    f.keys = keys
    f.disconnectEvents = () => f.emitted.filter(([event]) => event === 'disconnect')
    globalThis.__walletConnectRestore = f
    const config = { chains: [{ id: 1, name: 'Ethereum', rpcUrls: { default: { http: ['https://rpc.example'] } } }],
        emitter: { emit: (...args) => f.emitted.push(args) }, storage: null }
    f.connector = walletConnect({ projectId: 'test', id: 'test-wallet', name: 'Test', rdns: 'test.wallet',
        type: 'walletConnect', icon: '', mobile: { native: '', universal: '' }, isNewChainsStale: false })(config)
    return f
}

test('a failed initialization is shared by concurrent callers and can be retried', async () => {
    const f = fixture()
    f.failInitialization = true
    const failed = await Promise.allSettled([f.connector.getProvider(), f.connector.getProvider()])
    assert.ok(failed.every(result => result.status === 'rejected'))
    assert.equal(f.initializations, 1)
    const restored = await Promise.all([f.connector.getProvider(), f.connector.getProvider()])
    assert.ok(restored.every(provider => provider === f.provider))
    assert.equal(f.initializations, 2)
})

test('concurrent reads retire a broken session once and wait for an explicit reconnect', async () => {
    const f = fixture({ missingKey: true })
    await f.connector.setup()
    const reads = await Promise.all([f.connector.getAccounts(), f.connector.getAccounts(), f.connector.isAuthorized()])
    assert.deepEqual(reads, [[], [], false])
    assert.equal(f.connects, 0)
    assert.deepEqual([...f.sessions.keys()], ['unrelated'])
    assert.deepEqual(f.unsubscribed, ['broken'])
    assert.equal(f.connector.getSessionTopic(), undefined)
    assert.deepEqual(await f.connector.getAccounts(), [])
    f.connector.onSessionDelete({ topic: 'broken' })
    assert.equal(f.disconnectEvents().length, 1)
    await f.connector.connect({ chainId: 1 })
    assert.equal(await f.connector.isAuthorized(), true)
    assert.equal(f.connector.getSessionTopic(), 'new-1')
    assert.ok(f.sessions.has('unrelated'))
    assert.equal(f.initializations, 1, 'reuse the provider rather than leaking another relay client')
    f.connector.onSessionDelete({ topic: 'broken' })
    assert.equal(f.disconnectEvents().length, 1, 'a late old-topic event cannot disconnect the new session')

    f.keys.delete('new-1')
    await Promise.all([f.connector.getAccounts(), f.connector.isAuthorized()])
    assert.equal(f.disconnectEvents().length, 2, 'a replacement session can fail independently')
    assert.deepEqual(f.unsubscribed, ['broken', 'new-1'])
    assert.ok(f.sessions.has('unrelated'))
})

test('retiring a broken session cannot emit a late disconnect after reconnect completes', async () => {
    const f = fixture({ missingKey: true })
    await f.connector.setup()
    const cleanupStarted = Promise.withResolvers()
    const releaseCleanup = Promise.withResolvers()
    f.provider.signer.client.session.delete = async topic => {
        cleanupStarted.resolve()
        await releaseCleanup.promise
        f.sessions.delete(topic)
        f.provider.emit('session_delete', { topic })
    }
    const pendingRead = f.connector.getAccounts()
    try {
        await cleanupStarted.promise
        assert.equal(f.disconnectEvents().length, 1)
        assert.deepEqual(await f.connector.getAccounts(), [])
        await f.connector.connect({ chainId: 1 })
    } finally {
        releaseCleanup.resolve()
    }
    assert.deepEqual(await pendingRead, [])
    assert.equal(f.disconnectEvents().length, 1)
    assert.deepEqual(await f.connector.getAccounts(), [account])
    assert.equal(f.connector.getSessionTopic(), 'new-1')
})

test('disconnecting a corrupt session preserves other wallets and permits reconnecting', async () => {
    const f = fixture({ missingKey: true })
    await f.connector.getProvider()
    await f.connector.disconnect()
    assert.ok(f.sessions.has('unrelated'))
    assert.equal(f.disconnects, 0)
    assert.deepEqual(await f.connector.getAccounts(), [])
    await f.connector.connect({ chainId: 1 })
    assert.equal(f.connects, 1)
})

test('an unrelated missing-key error must not silently discard a healthy session', async () => {
    const f = fixture()
    f.disconnectError = new Error('No matching key for unrelated topic')
    await f.connector.getProvider()
    await assert.rejects(f.connector.disconnect(), /No matching key/)
    assert.deepEqual([...f.sessions.keys()], ['broken', 'unrelated'])
    assert.deepEqual(f.unsubscribed, [])
})
