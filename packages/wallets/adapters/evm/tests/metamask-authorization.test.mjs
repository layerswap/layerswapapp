import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'

const hooks = registerHooks({ resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/dist/esm/')) return nextResolve(`${specifier}.js`, context)
    return nextResolve(specifier, context)
} })
after(() => hooks.deregister())
const { getAuthorizationSession, rememberMetaMaskUnauthorized, recoverMetaMaskAuthorization } = await import('../dist/esm/transferProvider/metaMaskAuthorization.js')
const authorization = { chainId: 2818, account: `0x${'12'.repeat(20)}` }

test('only a definite unauthorized result schedules recovery on the next deliberate attempt', async () => {
    const calls = []
    const connector = { id: 'metaMaskSDK', reauthorize: async args => calls.push(args) }
    for (const error of [{ code: 4001 }, { code: -32603 }, new Error('timeout'), new Error('No transaction hash returned')]) {
        rememberMetaMaskUnauthorized(connector, authorization, error)
        await recoverMetaMaskAuthorization(connector, authorization)
    }
    assert.deepEqual(calls, [])
    rememberMetaMaskUnauthorized(connector, authorization, { cause: { code: 4100 } })
    assert.deepEqual(calls, [])
    await recoverMetaMaskAuthorization(connector, { ...authorization, chainId: 1 })
    await recoverMetaMaskAuthorization(connector, { ...authorization, account: `0x${'34'.repeat(20)}` })
    assert.deepEqual(calls, [])
    await recoverMetaMaskAuthorization(connector, authorization)
    await recoverMetaMaskAuthorization(connector, authorization)
    assert.deepEqual(calls, [authorization])
})

test('a rejected authorization stops the attempt and remains recoverable', async () => {
    let calls = 0
    const error = Object.assign(new Error('User rejected'), { code: 4001 })
    const connector = { id: 'metaMaskSDK', reauthorize: async () => { calls++; throw error } }
    rememberMetaMaskUnauthorized(connector, authorization, { code: 4100 })
    await assert.rejects(recoverMetaMaskAuthorization(connector, authorization), e => e === error)
    connector.reauthorize = async () => { calls++ }
    await recoverMetaMaskAuthorization(connector, authorization)
    assert.equal(calls, 2)
})

test('recovery never affects another connector or a non-SDK wallet', async () => {
    const calls = []
    const connector = { id: 'metaMaskSDK', reauthorize: async args => calls.push(args) }
    rememberMetaMaskUnauthorized(connector, authorization, { code: 4100 })
    await recoverMetaMaskAuthorization({ id: 'metaMaskSDK', reauthorize: () => assert.fail('another session') }, authorization)
    const injected = { id: 'injected', reauthorize: () => assert.fail('not MetaMask Connect') }
    rememberMetaMaskUnauthorized(injected, authorization, { code: 4100 })
    await recoverMetaMaskAuthorization(injected, authorization)
    assert.deepEqual(calls, [])
    await recoverMetaMaskAuthorization(connector, authorization)
    assert.deepEqual(calls, [authorization])
})

test('a late unauthorized response from an ended session cannot mark the new session for recovery', async () => {
    let session = {}
    const calls = []
    const connector = {
        id: 'metaMaskSDK', getAuthorizationSession: () => session,
        reauthorize: async args => calls.push(args),
    }
    const requestSession = getAuthorizationSession(connector)
    session = {}
    rememberMetaMaskUnauthorized(connector, authorization, { code: 4100 }, requestSession)
    await recoverMetaMaskAuthorization(connector, authorization)
    assert.deepEqual(calls, [])

    rememberMetaMaskUnauthorized(connector, authorization, { code: 4100 })
    await recoverMetaMaskAuthorization(connector, authorization)
    assert.deepEqual(calls, [authorization])
})
