export const formatAmount = (amount: number | undefined, precision = 12): string => {
    if (amount === undefined || isNaN(amount)) {
        return '-';
    }

    if (amount === 0) return '0';

    return amount.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: precision,
        roundingMode: 'trunc',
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
