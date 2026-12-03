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
