import assert from 'node:assert/strict'
import test from 'node:test'
import { flattenContext, MAX_CONTEXT_VALUE_LENGTH, MAX_NODES, sanitizeValue, serializeConsoleArgs } from '../telemetry-sanitizer.ts'

test('nested Error fields use the same redaction and length limits as ordinary strings', () => {
    const error = new Error('Bearer synthetic-secret ' + 'm'.repeat(MAX_CONTEXT_VALUE_LENGTH))
    error.name = 'n'.repeat(MAX_CONTEXT_VALUE_LENGTH + 100)
    error.stack = 'authorization=synthetic-secret\n' + 's'.repeat(MAX_CONTEXT_VALUE_LENGTH)
    const output = sanitizeValue({ cause: error }).cause
    for (const field of ['name', 'message', 'stack']) {
        assert.equal(output[field], sanitizeValue(error[field]))
        assert(output[field].endsWith('...[truncated]'))
        assert(output[field].length <= MAX_CONTEXT_VALUE_LENGTH + '...[truncated]'.length)
    }
    assert(!JSON.stringify(output).includes('synthetic-secret'))
})

test('serialized console arguments keep no cookie, basic credential or multi-word secret', () => {
    const headers = { cookie: 'session=synthetic-cookie; theme=dark', Authorization: 'Basic synthetic-basic', mnemonic: 'alpha beta gamma delta' }
    assert.equal(sanitizeValue(JSON.stringify(headers)),
        JSON.stringify({ cookie: '[REDACTED]', Authorization: '[REDACTED]', mnemonic: '[REDACTED]' }))
    assert.equal(sanitizeValue('Authorization: Basic synthetic-basic\nnext: ok'), 'Authorization: [REDACTED]\nnext: ok')
    assert.equal(sanitizeValue('mnemonic=alpha beta gamma, safe=ok'), 'mnemonic=[REDACTED], safe=ok')
    assert.equal(sanitizeValue("{ password: 'with \\' quote', safe: 1 }"), "{ password: '[REDACTED]', safe: 1 }")
    assert.equal(sanitizeValue('{"mnemonic":["alpha","beta"],"safe":["ok"]}'), '{"mnemonic":[REDACTED],"safe":["ok"]}')
    assert.equal(sanitizeValue(sanitizeValue('api_key=synthetic]')), 'api_key=[REDACTED]')
    assert.equal(serializeConsoleArgs(['request failed', { headers, nested: { seed_phrase: 'alpha beta' } }, 42, null]),
        'request failed {"headers":{"cookie":"[REDACTED]","Authorization":"[REDACTED]","mnemonic":"[REDACTED]"},"nested":{"seed_phrase":"[REDACTED]"}} 42 null')
    assert(!/synthetic|alpha|beta/.test(serializeConsoleArgs(['Bearer synthetic-bearer', headers])))
})

test('approved ordinary URL queries/fragments and financial investigation fields survive', () => {
    const url = 'https://test.invalid/swap/test-swap?from=ETHEREUM_SEPOLIA&toAsset=ETH&amount=0.01#details'
    const attributes = { page_url: url, 'url.full': url, wallet_address: 'test-wallet',
        swap_id: 'test-swap', transaction_hash: 'test-hash', requested_amount: '0.01' }
    for (const type of ['event', 'log', 'exception', 'measurement']) {
        const input = { type, payload: { attributes }, meta: { page: { url }, session: { id: 'test-session', attributes } } }
        assert.deepEqual(sanitizeValue(input), input)
    }
    assert.equal(sanitizeValue(url + '&api_key=synthetic-secret'), url + '&api_key=[REDACTED]')
})

test('WalletConnect relay auth and other credential query params are redacted inside console arguments', () => {
    const relay = 'wss://relay.walletconnect.org/?auth=eyJhbGciOiJFZERTQSJ9.synthetic-jwt&projectId=test-project&ua=wc-2'
    const serialized = serializeConsoleArgs(['WebSocket connection failed:', relay, { url: relay }])
    assert(!serialized.includes('synthetic-jwt'))
    assert(serialized.includes('projectId=test-project&ua=wc-2'))
    assert.equal(sanitizeValue(relay), 'wss://relay.walletconnect.org/?auth=[REDACTED]&projectId=test-project&ua=wc-2')
    for (const param of ['token', 'key', 'sig', 'secret', 'jwt', 'session_token', 'credential']) {
        assert.equal(sanitizeValue(`https://test.invalid/p?from=ETH&${param}=synthetic-secret&safe=ok`),
            `https://test.invalid/p?from=ETH&${param}=[REDACTED]&safe=ok`)
    }
    assert.equal(sanitizeValue('{"jwt":"synthetic-secret","safe":1}'), '{"jwt":"[REDACTED]","safe":1}')
})

test('credential-like nested keys are redacted by whole segment, ordinary lookalikes survive', () => {
    const redacted = {
        auth: 's', authToken: 's', 'x-auth-token': 's', clientSecret: 's', secret: 's', jwt: 's', idJwt: 's',
        sessionToken: 's', session_key: 's', credentials: { user: 's' }, password: 's', signature: 's', txSignature: 's',
    }
    const kept = {
        signatureRequired: true, author: 'Ada', isAuthenticated: true, oauthProvider: 'test',
        sessionId: 'test-session', session_id: 'test-session', session: { id: 'test-session' }, previousSession: 'prev',
    }
    const output = sanitizeValue({ outer: { inner: { ...redacted, ...kept } } }).outer.inner
    assert.deepEqual(output, { ...Object.fromEntries(Object.keys(redacted).map(key => [key, '[REDACTED]'])), ...kept })
})

test('OAuth callback query and fragment credentials are redacted in telemetry metadata', () => {
    for (const separator of ['?', '#']) {
        const url = `https://test.invalid/app/imtblRedirect${separator}code=synthetic-code&state=synthetic-state&code_verifier=synthetic-verifier&from=ETH&error_code=4001#details`
        const expected = `https://test.invalid/app/imtblRedirect${separator}code=[REDACTED]&state=[REDACTED]&code_verifier=[REDACTED]&from=ETH&error_code=4001#details`
        for (const type of ['event', 'log', 'exception', 'measurement']) {
            const input = { type, payload: { url, reason_code: 'user_rejected', error_code: '4001' }, meta: { page: { url } } }
            const output = sanitizeValue(input)
            assert.equal(output.meta.page.url, expected)
            assert.deepEqual(output.payload, { url: expected, reason_code: 'user_rejected', error_code: '4001' })
            assert.equal(input.meta.page.url, url)
        }
    }
    for (const key of ['CODE', 'State', 'code-verifier', 'codeVerifier']) {
        assert.equal(sanitizeValue(`https://test.invalid/#${key}=synthetic-secret&safe=ok`),
            `https://test.invalid/#${key}=[REDACTED]&safe=ok`)
    }
})

const MAX_DEPTH = 8 // mirrors the module-private constant in telemetry-sanitizer.ts
const token = { symbol: 'ETH', decimals: 18 }
const countValues = value => {
    if (value === null || typeof value !== 'object') return 1
    return 1 + Object.values(value).reduce((sum, child) => sum + countValues(child), 0)
}
const dag = (fanout, height) => {
    let node = { leaf: 1 }
    for (let level = 0; level < height; level++) {
        const parent = {}
        for (let i = 0; i < fanout; i++) parent['k' + i] = node
        node = parent
    }
    return node
}

test('shared non-cyclic references serialize as copies, never as [Circular]', () => {
    const outputs = [
        [sanitizeValue({ source: token, destination: token }), { source: token, destination: token }],
        [sanitizeValue([token, token]), [token, token]],
        [sanitizeValue({ swap: { source: token, destination: token } }), { swap: { source: token, destination: token } }],
    ]
    for (const [output, expected] of outputs) {
        assert.deepEqual(output, expected)
        assert(!JSON.stringify(output).includes('[Circular]'))
    }
    const error = new Error('boom')
    const errorOutput = sanitizeValue({ cause: error, context: error })
    assert.equal(typeof errorOutput.context, 'object')
    assert.deepEqual(errorOutput.context, errorOutput.cause)
    assert(!JSON.stringify(errorOutput).includes('[Circular]'))
    const consoleOutput = serializeConsoleArgs([{ a: token, b: token }])
    assert.equal(consoleOutput, JSON.stringify({ a: token, b: token }))
})

test('true cycles are still marked and ancestors are released on the cycle-return path', () => {
    const cyclic = { safe: 'ok' }
    cyclic.self = cyclic
    const output = sanitizeValue({ x: cyclic, y: cyclic })
    assert.equal(output.x.self, '[Circular]')
    assert.equal(output.y.safe, 'ok')
    assert.equal(output.y.self, '[Circular]')
    const a = {}
    const b = { a }
    a.b = b
    assert.deepEqual(sanitizeValue(a), { b: { a: '[Circular]' } })
})

test('reference identity is unobservable and inputs are not mutated', () => {
    for (const input of [{ swap: { source: token, destination: token } }, dag(3, 4)]) {
        const before = structuredClone(input)
        assert.deepEqual(sanitizeValue(input), sanitizeValue(structuredClone(input)))
        assert.deepEqual(input, before)
    }
})

test('node budget bounds width on the raw-value path', () => {
    for (const input of [dag(8, 12), Array(200_000).fill(token), Object.fromEntries(Array.from({ length: 50_000 }, (_, i) => ['k' + i, i]))]) {
        const output = sanitizeValue(input)
        assert(countValues(output) <= MAX_NODES + MAX_DEPTH + 1)
        const serialized = JSON.stringify(output)
        assert(serialized.includes('[Maximum size reached]'))
        assert(!serialized.includes('[Circular]'))
    }
})

test('flattenContext keeps shared references, marks cycles, redacts and truncates leaves', () => {
    assert.deepEqual(flattenContext({ swap: { source: token, destination: token } }), {
        'swap.source.symbol': 'ETH',
        'swap.source.decimals': '18',
        'swap.destination.symbol': 'ETH',
        'swap.destination.decimals': '18',
    })
    const c = { safe: 'ok' }
    c.self = c
    const cyclic = flattenContext({ c })
    assert.equal(cyclic['c.safe'], 'ok')
    assert.equal(cyclic['c.self'], '[Circular]')
    assert.equal(flattenContext({ nested: { api_key: 'x' } })['nested.api_key'], '[REDACTED]')
    const long = flattenContext({ long: 'y'.repeat(MAX_CONTEXT_VALUE_LENGTH + 10) })
    assert(long.long.endsWith('...[truncated]'))
})

test('depth limit applies through sanitizeValue', () => {
    let deep = { leaf: 'value' }
    for (let i = 0; i < 20; i++) deep = { nested: deep }
    assert(JSON.stringify(sanitizeValue(deep)).includes('[Maximum depth reached]'))
})
