export function parseUnits(value: number | string, decimals: number): bigint {
    const text = typeof value === 'number' ? numberToDecimalString(value) : value
    const match = /^(\d*)(?:\.(\d*))?$/.exec(text)
    if (!match || !(match[1] || match[2])) throw new Error(`Invalid decimal amount: ${value}`)
    const [, whole, fraction = ''] = match
    return BigInt((whole || '0') + fraction.slice(0, decimals).padEnd(decimals, '0'))
}

function numberToDecimalString(value: number): string {
    if (!Number.isFinite(value)) throw new Error(`Invalid decimal amount: ${value}`)
    const [mantissa, exponent = '0'] = value.toString().split('e')
    const [whole, fraction = ''] = mantissa.split('.')
    const digits = whole + fraction
    const point = whole.length + Number(exponent)
    if (point <= 0) return `0.${'0'.repeat(-point)}${digits}`
    if (point >= digits.length) return digits.padEnd(point, '0')
    return `${digits.slice(0, point)}.${digits.slice(point)}`
}
