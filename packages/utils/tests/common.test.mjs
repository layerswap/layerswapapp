import assert from 'node:assert/strict'
import test from 'node:test'
import {
    baseUnitsToNumber,
    browserOnlyMiddleware,
    bytesToHex,
    ceilUsd,
    checkStorageIsAvailable,
    classNames,
    floorUsd,
    formatUsd,
    getDateDifferenceString,
    groupBy,
    hexToBytes,
    isDiffByPercent,
    isGuid,
    isInIframe,
    sameBytes,
} from '../dist/esm/common.js'

test('binary and base-unit helpers preserve exact values', () => {
    assert.equal(bytesToHex(Uint8Array.from([0, 15, 16, 255])), '000f10ff')
    assert.deepEqual(hexToBytes('000F10ff'), Uint8Array.from([0, 15, 16, 255]))
    assert.deepEqual(hexToBytes(''), new Uint8Array())
    for (const invalid of ['abc', '0g', '0x00', ' 00']) assert.throws(() => hexToBytes(invalid), /Invalid hex string/)
    assert.equal(sameBytes(hexToBytes('00ff'), Uint8Array.from([0, 255])), true)
    assert.equal(sameBytes(hexToBytes('00ff'), Uint8Array.from([0, 254])), false)
    assert.equal(sameBytes(hexToBytes('00'), Uint8Array.from([0, 0])), false)
    assert.equal(sameBytes(undefined, new Uint8Array()), false)
    assert.equal(baseUnitsToNumber(100n, 7), 0.00001)
    assert.equal(baseUnitsToNumber(-12345n, 2), -123.45)
    assert.throws(() => baseUnitsToNumber(1n, -1), RangeError)
})

test('collection and class-name helpers retain their existing behavior', () => {
    assert.equal(classNames('one', false, undefined, null, 'two'), 'one two')
    assert.deepEqual(groupBy([1, 2, 3, 4], value => value % 2), { 0: [2, 4], 1: [1, 3] })
})

test('formatting and validation helpers retain their existing behavior', () => {
    assert.equal(formatUsd(1.5), '$1.50')
    assert.equal(formatUsd(0.001), '<$0.01')
    assert.equal(floorUsd(0.299), '0.29')
    assert.equal(ceilUsd(0.17001), '0.18')
    assert.equal(getDateDifferenceString(new Date(2024, 0, 1), new Date(2025, 0, 2)), '(1 year, 1 day ago)')
    assert.equal(isGuid('{fa3f93eb-9fea-44f3-a8a6-a5ced0f6d646}'), true)
    assert.equal(isGuid('not-a-guid'), false)
    assert.equal(isDiffByPercent(100, 111, 10), true)
})

test('browser helpers are safe during server rendering', () => {
    assert.equal(checkStorageIsAvailable('localStorage'), false)
    assert.equal(isInIframe(), false)
})

test('browser-only middleware skips persistence on the server and retains it in the browser', () => {
    const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
    const initializer = () => ({ ready: true })
    let middlewareCalls = 0
    const middleware = (storeInitializer) => {
        middlewareCalls += 1
        return storeInitializer
    }

    try {
        delete globalThis.window
        assert.equal(browserOnlyMiddleware(middleware)(initializer), initializer)
        assert.equal(middlewareCalls, 0)

        globalThis.window = {}
        assert.equal(browserOnlyMiddleware(middleware)(initializer), initializer)
        assert.equal(middlewareCalls, 1)
    } finally {
        if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow)
        else delete globalThis.window
    }
})
