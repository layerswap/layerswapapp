import assert from 'node:assert/strict'
import test from 'node:test'
import { truncateDecimals } from '../dist/esm/truncateDecimals.js'
import { displayUnits, divideDecimals, formatDecimalAmount, formatUnits, mulDivUp, parseUnits, toSafeNumber, tryParseUnits } from '../dist/esm/units.js'

test('unsigned units convert to numbers only within the safe integer range', () => {
  const max = BigInt(Number.MAX_SAFE_INTEGER)
  assert.equal(toSafeNumber(0n), 0)
  assert.equal(toSafeNumber(max), Number.MAX_SAFE_INTEGER)
  assert.throws(() => toSafeNumber(max + 1n), RangeError)
  assert.throws(() => toSafeNumber(-1n), RangeError)
})

test('decimal division keeps the inputs exact and truncates to the output precision', () => {
  assert.equal(divideDecimals('1.000000000000000000000001', '1e-24', 0), '1000000000000000000000001')
  assert.equal(divideDecimals(1e-19, 3e-19, 6), '0.333333')
  assert.equal(divideDecimals('1.9999', 2, 2), '0.99')
  assert.equal(divideDecimals(0.29, 0.1, 6), '2.9')
  assert.throws(() => divideDecimals(1, 0, 6), RangeError)
})

test('ceiling division works for signed products and divisors', () => {
  assert.equal(mulDivUp(-10n, 2n, 5n), -4n)
  assert.equal(mulDivUp(7n, -1n, 3n), -2n)
  assert.equal(mulDivUp(7n, 1n, -3n), -2n)
  assert.equal(mulDivUp(-7n, 1n, -3n), 3n)
  assert.equal(displayUnits(-100n, 2, 1, 'up'), '-1')
  assert.equal(displayUnits(-109n, 2, 1, 'up'), '-1')
})

test('decimal amounts convert to base units without floating-point loss', () => {
  assert.equal(parseUnits(0.00008005, 8), 8005n)
  assert.equal(parseUnits(1.2e-7, 8), 12n)
  assert.equal(parseUnits(1e21, 6), 10n ** 27n)
  assert.equal(parseUnits(1.005, 6), 1005000n)
  assert.equal(parseUnits('0.1', 18), 10n ** 17n)
  assert.equal(parseUnits('1.23456789012345678901e2', 18), 123456789012345678901n)
  assert.equal(parseUnits('.5', 1), 5n)
  assert.equal(parseUnits('5.', 1), 50n)
  assert.equal(parseUnits(0, 8), 0n)
})

test('digits beyond the token precision are truncated, never rounded up', () => {
  assert.equal(parseUnits(0.000080059, 8), 8005n)
  assert.equal(parseUnits('8005.9', 0), 8005n)
  assert.equal(parseUnits('1.4499999999999999999', 1), 14n)
})

test('base units round-trip through formatUnits', () => {
  for (const [value, decimals] of [[8005n, 8], [10n ** 17n, 18], [123456789n, 6], [0n, 8]]) {
    assert.equal(parseUnits(formatUnits(value, decimals), decimals), value)
  }
})

test('anything that is not a non-negative decimal is rejected', () => {
  for (const invalid of ['', '.', '-1', '0x1f40', '8e', ' 8005', '1,5', 'abc', -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.throws(() => parseUnits(invalid, 8), /Invalid decimal amount/, String(invalid))
  }
  for (const decimals of [undefined, Number.NaN, -1, 1.5]) {
    assert.throws(() => parseUnits('1', decimals), RangeError, String(decimals))
    assert.throws(() => formatUnits(1n, decimals), RangeError, String(decimals))
  }
})

test('minimums round up and invalid amounts are reported as missing', () => {
  assert.equal(parseUnits('0.0000001', 6, 'up'), 1n)
  assert.equal(parseUnits('0.0000010', 6, 'up'), 1n)
  assert.equal(tryParseUnits('1e-7', 8), 10n)
  for (const missing of [undefined, null, '', 'abc', '-1']) assert.equal(tryParseUnits(missing, 8), undefined)
})

test('exact amounts allow trailing zeros but reject fractions of one base unit', () => {
  assert.equal(parseUnits('1.2300000', 6, 'exact'), 1230000n)
  assert.equal(parseUnits('1e-18', 18, 'exact'), 1n)
  assert.throws(() => parseUnits('1e-7', 6, 'exact'), RangeError)
  assert.equal(tryParseUnits('0.9999999999999999999', 6, 'exact'), undefined)
})

test('decimal inputs expand exponents and keep exact digits without grouping or rounding', () => {
  assert.equal(formatDecimalAmount('0.040628320751147058', 18), '0.040628320751147058')
  assert.equal(formatDecimalAmount('1e-18', 18), '0.000000000000000001')
  assert.equal(formatDecimalAmount(1e-8, 8), '0.00000001')
  assert.equal(formatDecimalAmount('1234.5000', 2), '1234.5')
  assert.equal(formatDecimalAmount(0, 0), '0')
  for (const amount of ['1.0000001', 1.0000001]) {
    assert.equal(formatDecimalAmount(amount, 6), '1.0000001')
  }
  assert.equal(formatDecimalAmount(Number.NaN, 6), '')
})

test('display text keeps exact digits at the requested precision', () => {
  assert.equal(displayUnits(40628320751147058n, 18), '0.040628320751147058')
  assert.equal(displayUnits(1234567891234n, 6, 2), '1,234,567.89')
  assert.equal(displayUnits(1000001n, 6, 2), '1')
  assert.equal(displayUnits(1000001n, 6, 2, 'up'), '1.01')
  assert.equal(truncateDecimals(4.35, 2), '4.35')
})
