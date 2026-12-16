import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import ts from 'typescript'
import { createEngagementClock } from '../../../../packages/telemetry/src/engagement.ts'
import { createId } from '../../../../packages/telemetry/src/id.ts'

const compiled = ts.transpileModule(readFileSync(new URL('../../../../packages/telemetry/src/react.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText

for (const crypto of [undefined, {}, { randomUUID: () => 'secure-page-view-id' }]) {
    test(`page-view effect runs with ${crypto?.randomUUID ? 'secure crypto' : crypto ? 'crypto without randomUUID' : 'no crypto'}`, () => {
        const previous = Object.getOwnPropertyDescriptor(globalThis, 'crypto')
        Object.defineProperty(globalThis, 'crypto', { configurable: true, value: crypto })
        try {
            const records = []
            const effects = []
            const exports = {}
            const target = { addEventListener() {}, removeEventListener() {} }
            vm.runInNewContext(compiled, {
                exports, performance, queueMicrotask: fn => fn(), clearInterval() {},
                window: { ...target, setInterval: () => 1 },
                document: { ...target, visibilityState: 'hidden', hasFocus: () => false },
                require: name => ({
                    react: { useCallback: fn => fn, useEffect: effect => effects.push(effect) },
                    'next/web-vitals': { useReportWebVitals() {} },
                    './engagement': { createEngagementClock },
                    './id': { createId },
                })[name],
            })
            exports.TelemetryExperience({ route: '/swap', telemetry: {
                setTelemetryView() {}, captureEvent: (name, attributes) => records.push({ name, attributes }),
            } })
            const cleanup = effects[0]()
            cleanup()
            assert.equal(records.length, 1)
            assert.equal(records[0].attributes.step, 'page_viewed')
            assert.equal(records[0].attributes.route, '/swap')
            assert.match(records[0].attributes.page_view_id, crypto?.randomUUID ? /^secure-page-view-id$/ : /^[a-z0-9]+-[a-z0-9]+$/)
        } finally {
            if (previous) Object.defineProperty(globalThis, 'crypto', previous)
            else delete globalThis.crypto
        }
    })
}

// At-target DOM dispatch order: capture listeners run before non-capture ones.
function eventTarget() {
    const listeners = []
    const capture = options => options === true || Boolean(options?.capture)
    return {
        addEventListener(type, fn, options) { listeners.push({ type, fn, capture: capture(options) }) },
        removeEventListener(type, fn, options) {
            const index = listeners.findIndex(l => l.type === type && l.fn === fn && l.capture === capture(options))
            if (index >= 0) listeners.splice(index, 1)
        },
        dispatch(type) {
            const matching = listeners.filter(l => l.type === type)
            for (const l of [...matching.filter(l => l.capture), ...matching.filter(l => !l.capture)]) l.fn()
        },
        count: type => listeners.filter(l => l.type === type).length,
    }
}

test('final engagement is queued before the browser telemetry flush registered ahead of hydration', () => {
    let time = 0
    const buffer = []
    const sent = []
    const effects = []
    const exports = {}
    const documentTarget = eventTarget()
    const document = Object.assign(documentTarget, { visibilityState: 'visible', hasFocus: () => true })
    // The browser transport registers this non-capture listener before the component mounts.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sent.push(...buffer.splice(0)) })
    vm.runInNewContext(compiled, {
        exports, performance: { now: () => time }, queueMicrotask: fn => fn(), clearInterval() {},
        window: { ...eventTarget(), setInterval: () => 1 },
        document,
        require: name => ({
            react: { useCallback: fn => fn, useEffect: effect => effects.push(effect) },
            'next/web-vitals': { useReportWebVitals() {} },
            './engagement': { createEngagementClock },
            './id': { createId },
        })[name],
    })
    exports.TelemetryExperience({ route: '/swap', telemetry: {
        setTelemetryView() {}, captureEvent: (name, attributes) => buffer.push(attributes),
    } })
    const cleanup = effects[0]()
    time = 10_000
    document.visibilityState = 'hidden'
    document.dispatch('visibilitychange')
    assert.deepEqual(sent.map(record => record.step), ['page_viewed', 'engagement'])
    assert.equal(sent[1].active_ms, 10_000)
    assert.equal(buffer.length, 0)
    cleanup()
    assert.equal(document.count('visibilitychange'), 1)
})

test('Web Vitals keep the web-vitals type and lowercase keys existing queries use', () => {
    const measurements = []
    const exports = {}
    let report
    vm.runInNewContext(compiled, {
        exports,
        require: name => ({
            react: { useCallback: fn => fn, useEffect() {} },
            'next/web-vitals': { useReportWebVitals: fn => { report = fn } },
            './engagement': { createEngagementClock },
            './id': { createId },
        })[name],
    })
    exports.TelemetryExperience({ route: '/swap', telemetry: {
        captureMeasurement: (...args) => measurements.push(args),
    } })
    report({ name: 'LCP', value: 2500 })
    assert.deepEqual(measurements, [['lcp', 2500, 'web-vitals']])
})

test('a navigation key restarts the page view and is never sent', () => {
    const effects = []
    const records = []
    const exports = {}
    const target = { addEventListener() {}, removeEventListener() {} }
    vm.runInNewContext(compiled, {
        exports, performance, queueMicrotask: fn => fn(), clearInterval() {},
        window: { ...target, setInterval: () => 1 },
        document: { ...target, visibilityState: 'hidden', hasFocus: () => false },
        require: name => ({
            react: { useCallback: fn => fn, useEffect: (effect, deps) => effects.push({ effect, deps }) },
            'next/web-vitals': { useReportWebVitals() {} },
            './engagement': { createEngagementClock },
            './id': { createId },
        })[name],
    })
    const telemetry = { setTelemetryView() {}, captureEvent: (_name, attributes) => records.push(attributes) }
    for (const navigationKey of ['/0x1', '/0x2']) exports.TelemetryExperience({ telemetry, route: '/[searchParam]', navigationKey })
    assert.notDeepEqual([...effects[0].deps], [...effects[1].deps])
    for (const { effect } of effects) effect()()
    assert.notEqual(records[0].page_view_id, records[1].page_view_id)
    assert.doesNotMatch(JSON.stringify(records), /0x/)
})
