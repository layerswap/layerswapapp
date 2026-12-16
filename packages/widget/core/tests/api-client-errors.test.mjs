import assert from 'node:assert/strict'
import test, { after, afterEach } from 'node:test'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'
import { AxiosError, CanceledError } from 'axios'
import { ErrorHandler, setErrorLogger } from '@layerswap/widget-types'

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    // The real settings graph is browser-oriented; the client only needs a base URL and key.
    if (specifier.endsWith('/AppSettings')) {
      return { url: 'data:text/javascript,export default { LayerswapApiUri: "https://api.test", LayerswapApiKeys: { mainnet: "secret-api-key" }, ApiVersion: "mainnet" }', shortCircuit: true }
    }
    if (specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/dist/esm/')) {
      return nextResolve(`${specifier}.js`, context)
    }
    return nextResolve(specifier, context)
  },
})
after(() => hooks.deregister())

const { default: LayerSwapApiClient } = await import('../dist/esm/lib/apiClients/layerSwapApiClient.js')
const { createSwapAttempt } = await import('../dist/esm/lib/swapCreation.js')
const { registerWidgetErrorLogger } = await import('../dist/esm/lib/ErrorHandler.js')

afterEach(() => registerWidgetErrorLogger())

const SOURCE_ADDRESS = '0x1111111111111111111111111111111111111111'
const DESTINATION_ADDRESS = '0x2222222222222222222222222222222222222222'

test('settings and swaps use the current API key on the same client', async () => {
  const client = new LayerSwapApiClient()
  const requests = []
  const originalKey = LayerSwapApiClient.apiKey
  client._unauthInterceptor.defaults.adapter = client._authInterceptor.defaults.adapter = async config => {
    requests.push(config)
    return { config, data: {}, status: 200, headers: {} }
  }
  try {
    await client.GetLSNetworksAsync()
    LayerSwapApiClient.apiKey = 'other-key'
    await client.CreateSwapAsync({ amount: '1' })
    assert.equal(requests[0].headers['X-LS-APIKEY'], originalKey)
    assert.equal(requests[1].headers['X-LS-APIKEY'], 'other-key')
    assert.ok(requests[1].headers['X-LS-CORRELATION-ID'])
    assert.equal(JSON.parse(requests[1].data).amount, '1')
  } finally {
    LayerSwapApiClient.apiKey = originalKey
  }
})

test('a missing transaction stays retryable without reporting the expected 404', async () => {
  const reported = []
  setErrorLogger(event => reported.push(event))
  const client = new LayerSwapApiClient()
  client._unauthInterceptor.defaults.adapter = async config => {
    throw new AxiosError('Not indexed', 'ERR_BAD_REQUEST', config, {}, { status: 404, data: {} })
  }
  await assert.rejects(client.GetTransactionStatus('network', 'id'), /Not indexed/)
  assert.deepEqual(reported, [])
})

/** A client whose transport fails the way axios does: the error carries config, request and response. */
function failingClient() {
  const client = new LayerSwapApiClient()
  client._authInterceptor.defaults.adapter = async config => {
    const request = { url: config.url, headers: config.headers, xhr: 'XMLHttpRequest' }
    throw new AxiosError('Request failed with status code 500', 'ERR_BAD_RESPONSE', config, request, {
      status: 500, statusText: 'Internal Server Error', headers: {}, config,
      data: { error: { code: 'SERVER_ERROR', message: 'boom' } },
    })
  }
  return client
}

test('an API failure reaches onError without the axios config, headers, request or body', async () => {
  const reported = []
  setErrorLogger(event => reported.push(event))
  const params = { source_address: SOURCE_ADDRESS, destination_address: DESTINATION_ADDRESS, source_network: 'A', destination_network: 'B' }
  await assert.rejects(failingClient().CreateSwapAsync(params), error => error instanceof AxiosError)

  assert.equal(reported.length, 1)
  const [event] = reported
  assert.equal(event.type, 'APIError')
  assert.equal(event.status, 500)
  assert.equal(event.cause.status, 500)
  assert.equal(event.cause.code, 'ERR_BAD_RESPONSE')
  assert.equal(event.cause.method, 'post')
  // A foreign error's URL may be a provider URL with a key in its path; the route lives in `endpoint`.
  assert.equal(event.cause.url, 'https://api.test')
  assert.equal(event.endpoint, '/swaps')
  for (const field of ['config', 'headers', 'request', 'data', 'response']) {
    assert.equal(Object.hasOwn(event.cause, field), false, `cause must not carry ${field}`)
  }
  const serialized = JSON.stringify(event)
  assert.doesNotMatch(serialized, /secret-api-key|X-LS-APIKEY/i)
  assert.doesNotMatch(serialized, new RegExp(`${SOURCE_ADDRESS}|${DESTINATION_ADDRESS}`))
})

test('the reported route drops the query string', async () => {
  const reported = []
  setErrorLogger(event => reported.push(event))
  await assert.rejects(failingClient().GetDepositActionsAsync('swap-1', SOURCE_ADDRESS))
  assert.equal(reported[0].endpoint, '/swaps/swap-1/deposit_actions')
  assert.equal(reported[0].cause.url, 'https://api.test')
  assert.equal(reported[0].cause.method, 'get')
})

test('cancelling a status fetch aborts its HTTP transport without reporting a host error', async () => {
  const reported = []
  setErrorLogger(event => reported.push(event))
  const client = new LayerSwapApiClient()
  const controller = new AbortController()
  const started = Promise.withResolvers()
  client._authInterceptor.defaults.adapter = config => new Promise((_, reject) => {
    started.resolve(config)
    if (!config.signal) {
      reject(new Error('The HTTP request must receive its cancellation signal'))
      return
    }
    config.signal.addEventListener('abort', () => reject(new CanceledError('cancelled', config)), { once: true })
  })
  const pending = client.fetcher('/swaps/swap-1?exclude_deposit_actions=true', { signal: controller.signal })
  const rejected = assert.rejects(pending, error => error.code === 'ERR_CANCELED')
  try {
    const config = await started.promise
    assert.equal(config.signal, controller.signal)
  } finally {
    controller.abort()
    await rejected
  }
  assert.deepEqual(reported, [])
})

test('re-reporting an authorization failure through the withdrawal boundary cannot expose request internals', async () => {
  const reported = []
  setErrorLogger(event => reported.push(event))
  try {
    await failingClient().AuthorizeSwapAsync('swap-1', 'secret-signed-authorization', SOURCE_ADDRESS)
  } catch (error) {
    // The withdrawal handler must retain this original error for recovery/classification.
    assert.ok(error instanceof AxiosError)
    ErrorHandler({ type: 'SwapWithdrawalError', message: error.message, cause: error, swapId: 'swap-1' })
  }
  assert.deepEqual(reported.map(event => event.type), ['APIError', 'SwapWithdrawalError'])
  assert.equal(reported[0].occurrenceId, reported[1].occurrenceId)
  assert.doesNotMatch(JSON.stringify(reported), /secret-api-key|X-LS-APIKEY|secret-signed-authorization/i)
})

test('the onError occurrence id matches the swap_creation_failed lifecycle event for the same failure', async () => {
  const reported = []
  const lifecycle = []
  setErrorLogger(event => reported.push(event))
  const client = failingClient()
  await assert.rejects(createSwapAttempt(
    async () => ({ request: () => client.CreateSwapAsync({ source_address: SOURCE_ADDRESS }), useGasless: false, onCreated: [] }),
    { path: 'test.createSwap', lifecycleContext: {}, onLifecycle: event => lifecycle.push(event), onGaslessUnavailable: () => {} },
  ))
  const failed = lifecycle.find(event => event.step === 'swap_creation_failed')
  assert.ok(failed?.occurrenceId)
  assert.equal(reported.length, 1)
  assert.equal(reported[0].occurrenceId, failed.occurrenceId)
})
