import { displayUnits, formatUnits, tryParseUnits } from './units.js'

export function isScientific(x: string | number | undefined): boolean {
    const s = String(x);

    // 1) If it’s already a string that “looks like” sci-notation, catch it:
    if (/^[+-]?\d+(?:\.\d+)?[eE][+-]?\d+$/.test(s)) {
        return true;
    }

    // 2) Otherwise, convert to Number (in case it's a numeric string or other)
    //    and see if toString() uses 'e' (lowercased for consistency):
    return Number(s).toString().toLowerCase().includes('e');
}

/** Display formatter: truncates to `decimals` and adds thousands separators (returns a
 * localized string, e.g. "1,234.56"). Use for UI text, not for amount math. */
export function truncateDecimals(value: number, decimals = 0): string {
    const units = tryParseUnits(Math.abs(value), decimals)
    if (units === undefined) return Number(value).toLocaleString('en-US')
    return displayUnits(value < 0 ? -units : units, decimals)
}

/** Ceil to `decimals` (number in, number out). Values already representable at
 * `decimals` pass through unchanged — a raw `Math.ceil(value * factor)` would
 * bump them a full step up on float dust (0.1 * 1e6 === 100000.00000000001). */
export function ceilToDecimals(value: number, decimals: number): number {
    if (!Number.isFinite(value)) return 0;
    const factor = 10 ** decimals;
    const nearest = Number(value.toFixed(decimals));
    if (nearest >= value) return nearest;
    return Number((nearest + 1 / factor).toFixed(decimals));
}

/** Truncates a decimal amount to `decimals`, without separators. An invalid amount is returned unchanged. */
export function truncateToDecimals(value: string, decimals: number): string {
    const amount = value.trim()
    const units = tryParseUnits(amount, decimals)
    return units === undefined ? amount : formatUnits(units, decimals)
}

/** Numeric round to `decimals` (number in, number out). Non-finite inputs (e.g. Infinity
 * from a divide-by-zero price) return 0 — isNaN() misses Infinity. */
export function roundToDecimals(value: number, decimals: number | undefined) {
    if (!Number.isFinite(value)) return 0;
    return decimals !== undefined ? Number(value.toFixed(decimals)) : value;
}
