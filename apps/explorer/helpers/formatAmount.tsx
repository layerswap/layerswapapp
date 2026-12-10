export const formatAmount = (amount: number | undefined, precision = 12): string => {
    if (amount === undefined || isNaN(amount)) {
        return '-';
    }

    if (amount === 0) return '0';

    const factor = Math.pow(10, precision);
    const truncated = Math.trunc(amount * factor) / factor;

    return truncated.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: precision,
    });
};

/** Rounds to `decimals`; keeps undefined as-is and avoids exponent notation. */
export const roundDecimals = (value: number | undefined, decimals: number | undefined) => {
    if (value === undefined || decimals === undefined) return value;
    const rounded = Number(value.toFixed(decimals));
    if (rounded.toString().includes('e')) {
        return rounded.toFixed(decimals);
    }
    return rounded;
};
