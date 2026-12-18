import { divideDecimals } from "@layerswap/utils/common";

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

export function usdToTokenAmount(usd: number, priceInUsd: number, token?: { precision?: number; decimals?: number }): string {
    if (!Number.isFinite(usd) || !Number.isFinite(priceInUsd) || usd <= 0 || priceInUsd <= 0) {
        return '0';
    }
    const precision = token?.precision ?? 6;
    return divideDecimals(usd, priceInUsd, Math.min(precision, token?.decimals ?? precision));
}
