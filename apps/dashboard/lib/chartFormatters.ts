export type ChartFormatter = (value: number) => string;

export const usNumberformatter = (value: number, decimals = 0): string =>
    Intl.NumberFormat("us", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    })
        .format(Number(value))
        .toString();

export const chartFormatters: Record<string, ChartFormatter> = {
    Count: (n) => `${usNumberformatter(n)}`,
    Volume: (n) => `$ ${usNumberformatter(n)}`,
    Delta: (n) => `${usNumberformatter(n, 2)}%`,
};

export const Kpis = {
    Count: "Count",
    Volume: "Volume",
} as const;
