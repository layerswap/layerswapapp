type UnitRounding = 'down' | 'up' | 'exact'

function decimalParts(value: number | string) {
    const match = /^(\d*)(?:\.(\d*))?(?:e([+-]?\d{1,3}))?$/i.exec(String(value))
    if (!match || !(match[1] || match[2])) throw new Error(`Invalid decimal amount: ${value}`)
    const [, whole, fraction = '', exponent = '0'] = match
    return { digits: BigInt(whole + fraction), scale: fraction.length - Number(exponent) }
}

/** Convert to base units. Use 'exact' to reject fractions of a base unit. */
export function parseUnits(value: number | string, decimals: number, rounding: UnitRounding = 'down'): bigint {
    assertDecimals(decimals)
    const { digits, scale: inputScale } = decimalParts(value)
    const shift = decimals - inputScale
    if (shift >= 0) return digits * 10n ** BigInt(shift)
    const scale = 10n ** BigInt(-shift)
    if (rounding === 'exact' && digits % scale !== 0n) {
        throw new RangeError('Amount exceeds token precision')
    }
    return rounding === 'up' ? mulDivUp(digits, 1n, scale) : digits / scale
}

/** Divide non-negative decimals, truncating only the final result. */
export function divideDecimals(value: number | string, divisor: number | string, decimals: number): string {
    assertDecimals(decimals)
    const a = decimalParts(value)
    const b = decimalParts(divisor)
    const shift = decimals + b.scale - a.scale
    const units = shift >= 0
        ? (a.digits * 10n ** BigInt(shift)) / b.digits
        : a.digits / (b.digits * 10n ** BigInt(-shift))
    return formatUnits(units, decimals)
}

/** Same as `parseUnits`, but returns undefined for a missing or invalid amount. */
export function tryParseUnits(value: number | string | null | undefined, decimals: number, rounding?: UnitRounding): bigint | undefined {
    if (value == null) return undefined
    try {
        return parseUnits(value, decimals, rounding)
    } catch {
        return undefined
    }
}

/** Exact decimal text of a base-unit amount; the inverse of `parseUnits`. */
export function formatUnits(value: bigint, decimals: number): string {
    assertDecimals(decimals)
    const negative = value < 0n
    const digits = (negative ? -value : value).toString().padStart(decimals + 1, '0')
    const whole = digits.slice(0, digits.length - decimals)
    const fraction = digits.slice(digits.length - decimals).replace(/0+$/, '')
    return `${negative ? '-' : ''}${whole}${fraction ? `.${fraction}` : ''}`
}

/** Plain decimal text for inputs. Preserve excess digits so validation can flag them. */
export function formatDecimalAmount(amount: string | number, decimals: number): string {
    if (typeof amount !== 'string' && !Number.isFinite(amount)) return ''
    const units = tryParseUnits(amount, decimals, 'exact')
    return units === undefined ? String(amount) : formatUnits(units, decimals)
}

/** Display text for a base-unit amount, e.g. "1,234.56". Never parse this back into an amount. */
export function displayUnits(value: bigint, decimals: number, precision = decimals, rounding: 'down' | 'up' = 'down'): string {
    const step = 10n ** BigInt(Math.max(0, decimals - precision))
    const rounded = (rounding === 'up' ? mulDivUp(value, 1n, step) : value / step) * step
    const [whole, fraction] = formatUnits(rounded, decimals).split('.')
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    return fraction ? `${grouped}.${fraction}` : grouped
}

/** Convert unsigned units for APIs that require a JS number. */
export function toSafeNumber(units: bigint): number {
    if (units < 0n || units > Number.MAX_SAFE_INTEGER) {
        throw new RangeError('Amount must be a non-negative safe integer')
    }
    return Number(units)
}

/** Approximate number for analytics and USD estimates. */
export function baseUnitsToNumber(value: bigint, decimals: number): number {
    const result = Number(formatUnits(value, decimals))
    if (!Number.isFinite(result)) throw new RangeError('Base-unit value is outside the finite number range')
    return result
}

export function minBigInt(first: bigint, ...rest: bigint[]): bigint {
    return rest.reduce((min, value) => value < min ? value : min, first)
}

export function maxBigInt(first: bigint, ...rest: bigint[]): bigint {
    return rest.reduce((max, value) => value > max ? value : max, first)
}

/** `value * numerator / denominator`, rounded up. */
export function mulDivUp(value: bigint, numerator: bigint, denominator: bigint): bigint {
    const product = value * numerator
    const quotient = product / denominator
    const remainder = product % denominator
    // BigInt truncates toward zero, which is already the ceiling for negative results.
    return remainder !== 0n && (remainder > 0n) === (denominator > 0n) ? quotient + 1n : quotient
}

function assertDecimals(decimals: number): void {
    if (!Number.isSafeInteger(decimals) || decimals < 0) {
        throw new RangeError('Decimals must be a non-negative safe integer')
    }
}
