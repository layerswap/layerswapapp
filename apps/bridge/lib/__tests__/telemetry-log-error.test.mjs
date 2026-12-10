import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { ErrorHandler, setErrorLogger, defaultErrorLogger } from '@layerswap/widget-types'
import { flattenContext } from '../telemetry-sanitizer.ts'

const compiled = ts.transpileModule(readFileSync(new URL('../../components/utils/logError.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText

function loadLogError(impact, nodeEnv = 'production') {
    const records = []
    const exports = {}
    vm.runInNewContext(compiled, {
        exports, console, Error, process: { env: { NODE_ENV: nodeEnv } },
        require: name => ({
            '../../lib/telemetry': {
                captureEvent: (name, attributes) => records.push({ kind: 'event', name, attributes }),
                captureException: (error, context) => records.push({ kind: 'exception', error, context }),
            },
            '../../lib/telemetry-error-policy': { widgetErrorImpact: () => impact },
        })[name],
    })
    return { logError: exports.logError, records }
}

// Arbitrary widget-supplied details must never overwrite the classification fields.
const colliding = {
    source: 'spoofed', eventType: 'spoofed', impact: 'spoofed', occurrence_id: 'spoofed', reason_code: 'spoofed',
    error_category: 'spoofed', error_type: 'spoofed', extra: 'kept',
}
const event = { type: 'swap_error', message: 'failed', name: 'SwapError', occurrenceId: 'occ-1', reasonCode: 'rpc_error', ...colliding }

test('user-impact exceptions keep their own classification fields over colliding details', () => {
    const { logError, records } = loadLogError('user')
    logError(event)
    assert.equal(records.length, 1)
    const { context } = records[0]
    assert.equal(context.source, 'layerswap-widget')
    assert.equal(context.eventType, 'swap_error')
    assert.equal(context.impact, 'user')
    assert.equal(context.occurrence_id, 'occ-1')
    assert.equal(context.reason_code, 'rpc_error')
    assert.equal(context.extra, 'kept')
})

test('diagnostic events keep their own classification fields over colliding details', () => {
    const { logError, records } = loadLogError('diagnostic')
    logError(event)
    const { attributes } = records[0]
    assert.equal(attributes.source, 'layerswap-widget')
    assert.equal(attributes.impact, 'diagnostic')
    assert.equal(attributes.error_category, 'swap_error')
    assert.equal(attributes.error_type, 'SwapError')
    assert.equal(attributes.occurrence_id, 'occ-1')
    assert.equal(attributes.reason_code, 'rpc_error')
    assert.equal(attributes.extra, 'kept')
})

test('diagnostics drop stacks and viem argument blocks, and repeat once per page load', () => {
    const { logError, records } = loadLogError('diagnostic')
    const diagnostic = address => ({
        type: 'BalanceProviderError', name: 'ContractFunctionExecutionError',
        message: `The contract function "balanceOf" reverted.\n\nContract Call:\n  address: ${address}\n  args: (${address})`,
        stack: 'ContractFunctionExecutionError: ...\n    at chunk.js:1:1',
        cause: { name: 'CallExecutionError', message: 'execution reverted\ndata: 0xdead', stack: 'at x' },
    })
    logError(diagnostic('0xAbC123'))
    logError(diagnostic('0xDEF456'))
    assert.equal(records.length, 1)
    const { attributes } = records[0]
    assert.equal(attributes.message, 'The contract function "balanceOf" reverted.')
    assert.equal(attributes.stack, undefined)
    assert.equal(attributes.cause.name, 'CallExecutionError')
    assert.equal(attributes.cause.message, 'execution reverted')
    assert.equal(attributes.cause.stack, undefined)
    logError({ ...diagnostic('0x1'), message: 'A different failure' })
    assert.equal(records.length, 2)
})

test('user-impact exceptions are never deduplicated by the diagnostic policy', () => {
    const { logError, records } = loadLogError('user')
    logError(event); logError(event)
    assert.equal(records.length, 2)
})

test('wallet RPC diagnostics survive the public report, bridge logger and telemetry flattening', t => {
    const { logError, records } = loadLogError('user')
    t.after(() => setErrorLogger(defaultErrorLogger))
    setErrorLogger(logError)
    const wallet = Object.assign(new Error('UNKNOWN_ERROR'), {
        code: 163, data: { error: {
            code: 41, data: { execution_error: { contract_address: '0x123', error: 'Assertion failed' } },
            request: { signature: 'private-request' },
        } },
    })
    ErrorHandler({ type: 'SwapWithdrawalError', name: 'UnexpectedErrorMessage', message: 'UNKNOWN_ERROR',
        reasonCode: 'unknown_error', cause: new Error('Wallet failed', { cause: wallet }) })
    assert.equal(records.length, 1)
    const fields = flattenContext(records[0].context)
    assert.equal(fields['cause.cause.code'], '163')
    assert.equal(fields['cause.cause.data.error.code'], '41')
    assert.equal(fields['cause.cause.data.error.data.execution_error.error.message'], 'Assertion failed')
    assert.equal(fields.impact, 'user')
    assert.equal(fields.reason_code, 'unknown_error')
    assert.doesNotMatch(JSON.stringify(fields), /private-request|signature/)
})

test('local diagnostics retain repeated occurrences, multiline details and stacks', () => {
    const { logError, records } = loadLogError('diagnostic', 'development')
    const diagnostic = { ...event, message: 'failed\ncall details', stack: 'at widget.ts:10', cause: { message: 'cause\ndetails', stack: 'at rpc.ts:20' } }
    logError(diagnostic)
    logError(diagnostic)
    assert.equal(records.length, 2)
    for (const { attributes } of records) {
        assert.equal(attributes.message, diagnostic.message)
        assert.equal(attributes.stack, diagnostic.stack)
        assert.deepEqual(attributes.cause, diagnostic.cause)
    }
})
