import { formatUnits, parseUnits } from "@layerswap/utils/common";

/** Format token amounts with adaptive decimals by default.
 *  Explicit precision returns ungrouped amounts for form values. */
export function formatTokenAmount(value: number, precision?: number): string {
    if (!Number.isFinite(value)) return '';
    if (value === 0) return '0';
    let maximumFractionDigits: number;
    if (value >= 1000) maximumFractionDigits = 0;
    else if (value >= 10) maximumFractionDigits = 2;
    else if (value >= 1) maximumFractionDigits = 4;
    else maximumFractionDigits = 6;
    return value.toLocaleString('en-US', { maximumFractionDigits: precision ?? maximumFractionDigits, useGrouping: precision === undefined, });
}

function decimalPlaces(value: number): number {
    const [mantissa, exponent = '0'] = String(value).split('e');
    const fraction = mantissa.split('.')[1] ?? '';
    return Math.max(0, fraction.length - Number(exponent));
}

/** Preserve both inputs, including small prices in scientific notation, until the final division. */
export function usdToTokenAmount(usd: number, priceInUsd: number, precision: number): string {
    if (!Number.isFinite(usd) || !Number.isFinite(priceInUsd) || usd <= 0 || priceInUsd <= 0) {
        return '0';
    }
    const scale = Math.max(decimalPlaces(usd), decimalPlaces(priceInUsd));
    const numerator = parseUnits(usd, scale) * 10n ** BigInt(precision);
    return formatUnits(numerator / parseUnits(priceInUsd, scale), precision);
}
