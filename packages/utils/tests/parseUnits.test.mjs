import assert from 'node:assert/strict'
import test from 'node:test'
import { formatUnits } from '../dist/esm/formatUnits.js'
import { parseUnits } from '../dist/esm/parseUnits.js'

test('decimal amounts convert to base units without floating-point loss', () => {
  assert.equal(parseUnits(0.00008005, 8), 8005n)
  assert.equal(parseUnits(1.2e-7, 8), 12n)
  assert.equal(parseUnits(1e21, 6), 10n ** 27n)
  assert.equal(parseUnits(1.005, 6), 1005000n)
  assert.equal(parseUnits('0.1', 18), 10n ** 17n)
  assert.equal(parseUnits('.5', 1), 5n)
  assert.equal(parseUnits('5.', 1), 50n)
  assert.equal(parseUnits(0, 8), 0n)
})

test('digits beyond the token precision are truncated, never rounded up', () => {
  assert.equal(parseUnits(0.000080059, 8), 8005n)
  assert.equal(parseUnits('8005.9', 0), 8005n)
})

test('base units round-trip through formatUnits', () => {
  for (const [value, decimals] of [[8005n, 8], [10n ** 17n, 18], [123456789n, 6], [0n, 8]]) {
    assert.equal(parseUnits(formatUnits(value, decimals), decimals), value)
  }
})

test('anything that is not a non-negative decimal is rejected', () => {
  for (const invalid of ['', '.', '-1', '0x1f40', '8e3', ' 8005', '1,5', 'abc', -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => parseUnits(invalid, 8), /Invalid decimal amount/, String(invalid))
  }
})
