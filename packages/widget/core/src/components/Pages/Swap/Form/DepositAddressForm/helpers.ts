import { DetailedQuoteModel } from "@/hooks/useDetailedQuote";
import type { Token } from "@layerswap/widget-types";
import { formatPercent } from "@/components/utils/formatPercent";
import { formatUsd } from "@/components/utils/formatUsdAmount";
import { formatTokenAmount } from "@/components/utils/formatTokenAmount";

export function formatFee(percentageFee: number, fixedFeeUsd: number): string {
    const parts: string[] = [];
    const pct = formatPercent(percentageFee);
    if (pct) parts.push(pct);
    if (fixedFeeUsd > 0) parts.push(formatUsd(fixedFeeUsd));
    return parts.join(' + ') || 'Free';
}

export function formatMinimum(quotes: DetailedQuoteModel[] | undefined, token: Pick<Token, 'asset'> | undefined): string | null {
    const min = quotes?.length ? Math.min(...quotes.map(q => q.min_amount)) : undefined;
    return min && token ? `${formatTokenAmount(min)} ${token.asset}` : null;
}

export function formatTierRange(tier: DetailedQuoteModel, isFirst: boolean, isLast: boolean, asset: string): string {
    const min = formatTokenAmount(tier.min_amount);
    const max = formatTokenAmount(tier.max_amount);
    if (isFirst) return `Up to ${max} ${asset}`;
    if (isLast) return `Over ${min} ${asset}`;
    return `${min} – ${max} ${asset}`;
}
