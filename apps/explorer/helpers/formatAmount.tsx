export const formatAmount = (amount: number | undefined): string => {
    if (amount === undefined || isNaN(amount)) {
        return '-';
    }

    if (amount < 1000) amount

    if (amount === 0) '0.00'

    return amount.toLocaleString(undefined, {
        maximumFractionDigits: 12,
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
