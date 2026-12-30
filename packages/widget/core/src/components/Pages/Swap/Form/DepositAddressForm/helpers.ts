import { english, type Translator } from "@layerswap/ui-kit/localization"
import { DetailedQuoteModel } from "@/hooks/useDetailedQuote";
import { formatPercent } from "@/components/utils/formatPercent";
import { formatUsd } from "@/components/utils/formatUsdAmount";
import { formatTokenAmount } from "@/components/utils/formatTokenAmount";

export function formatFee(percentageFee: number, fixedFeeUsd: number, t: Translator = english): string {
    const parts: string[] = [];
    const pct = formatPercent(percentageFee);
    if (pct) parts.push(pct);
    if (fixedFeeUsd > 0) parts.push(formatUsd(fixedFeeUsd));
    return parts.join(' + ') || t("Free");
}

export function formatTierRange(tier: DetailedQuoteModel, isFirst: boolean, isLast: boolean, asset: string, t: Translator = english): string {
    const min = formatTokenAmount(tier.min_amount);
    const max = formatTokenAmount(tier.max_amount);
    if (isFirst) return t("Up to {max} {asset}", { max, asset });
    if (isLast) return t("Over {min} {asset}", { min, asset });
    return `${min} – ${max} ${asset}`;
}
