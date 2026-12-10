import assert from 'node:assert/strict'
import test from 'node:test'
import { widgetErrorImpact } from '../telemetry-error-policy.ts'
import { getErrorOccurrenceId } from '@layerswap/widget-types'
import { resolveTelemetryRelease } from '../telemetry-release.cjs'
import { userRejectedError } from '@layerswap/wallet-core/errors'

test('balance, gas and interceptor diagnostics are not user operation failures', () => {
    for (const type of ['BalanceResolverError', 'BalanceProviderError', 'GasProviderError', 'FeesPerGasError', 'APIError', 'SwapCatchupError', 'GasMiscalculation']) {
        assert.equal(widgetErrorImpact({ type, message: 'request failed' }), 'diagnostic')
    }
    for (const type of ['SwapWithdrawalError', 'TransactionFailed', 'ErrorFallback', 'SwapFailed']) {
        assert.equal(widgetErrorImpact({ type, message: 'failed' }), 'user')
    }
    // The rejected UI label carries no classification; only an adapter-declared decline is expected.
    assert.equal(widgetErrorImpact({ type: 'SwapWithdrawalError', name: 'TransactionRejected', message: 'Execute failed' }), 'user')
    assert.equal(widgetErrorImpact({ type: 'SwapWithdrawalError', message: 'declined', cause: userRejectedError() }), 'expected')
    assert.equal(widgetErrorImpact({ type: 'APIError', message: 'User denied the request' }), 'expected')
})

test('same failure links interceptor, lifecycle and wrapped handler; separate failures never merge by text', () => {
    const failure = new Error('provider failure')
    const interceptor = { type: 'APIError', cause: failure }
    const wrapper = { type: 'SwapWithdrawalError', cause: failure }
    const id = getErrorOccurrenceId(interceptor)
    assert.equal(getErrorOccurrenceId(failure), id)
    assert.equal(getErrorOccurrenceId(wrapper), id)
    assert.equal(getErrorOccurrenceId(Object.freeze({ cause: wrapper })), id)
    assert.notEqual(getErrorOccurrenceId(new Error('provider failure')), id)
    assert.equal(getErrorOccurrenceId('provider failure'), undefined)
    const cycle = {}; cycle.cause = cycle
    assert.equal(getErrorOccurrenceId(cycle), getErrorOccurrenceId(cycle))
})

test('error reporting classifies the same occurrence without a lifecycle event or message matching', () => {
    const cause = Object.assign(new Error('Request declined'), { code: 'ACTION_REJECTED' })
    assert.equal(widgetErrorImpact({ type: 'SwapWithdrawalError', message: 'Withdrawal failed', cause }), 'expected')
    assert.equal(widgetErrorImpact({ type: 'WalletError', message: 'Declined', reasonCode: 'user_rejected' }), 'expected')
    assert.equal(widgetErrorImpact({ type: 'WalletError', message: 'user rejected', reasonCode: 'unauthorized' }), 'user')
    assert.equal(widgetErrorImpact({ type: 'WalletError', message: 'Account unavailable', cause: { code: 4100 } }), 'user')
})

test('release uses CI identity, never labels an unidentified production build local', () => {
    assert.equal(resolveTelemetryRelease({ VERCEL_GIT_COMMIT_SHA: 'vercel-sha' }, true), 'vercel-sha')
    assert.equal(resolveTelemetryRelease({ GITHUB_SHA: 'github-sha' }, true), 'github-sha')
    assert.equal(resolveTelemetryRelease({ NEXT_PUBLIC_TELEMETRY_RELEASE: 'release-1', GITHUB_SHA: 'sha' }, true), 'release-1')
    assert.equal(resolveTelemetryRelease({}, true), 'unknown-release')
    assert.equal(resolveTelemetryRelease({}, false), 'local')
})
