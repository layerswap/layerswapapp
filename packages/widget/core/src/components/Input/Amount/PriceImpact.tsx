import { useLocalization, type Locale } from "@layerswap/ui-kit/localization"
import { localizeAmount } from "@/components/utils/localizeAmount"
import { type Refuel } from '@layerswap/widget-types';
import { FC, useMemo } from "react";
import { Triangle } from "lucide-react";
import { Tooltip, TooltipArrow, TooltipContent, TooltipTrigger } from "@layerswap/ui-kit/internal";
import { SwapQuote } from "@/lib/apiClients/layerSwapApiClient";
import clsx from 'clsx';
import { resolvePriceImpactValues } from "@/lib/fees";

type PriceImpactProps = {
    quote: SwapQuote | undefined;
    className?: string;
    refuel: Refuel | undefined;
};


export const PriceImpact: FC<PriceImpactProps> = ({
    quote,
    refuel,
    className
}) => {
    const { t, locale } = useLocalization();
    const priceImpactValues = useMemo(() => quote ? resolvePriceImpactValues(quote, refuel) : undefined, [quote, refuel]);

    if (priceImpactValues === undefined) return null;

    const percentage = priceImpactValues.priceImpactPercentage;
    const formatExpense = (amount?: number) =>
        amount == null ? "—" : formatCurrency(-Math.abs(amount), locale);

    return (<>
        <Tooltip openOnClick>
            <TooltipTrigger asChild>
                <span data-attr="price-impact" className={clsx("flex text-secondary-text items-center cursor-default hover:text-primary-text",
                    className,
                    { "text-warning-foreground hover:text-warning-foreground/80": priceImpactValues.highMarketPriceImpact }
                )}>
                    <span className="flex items-center gap-0.5">
                        <span className="relative -top-px">(</span>
                        <Triangle fill="currentColor" className={`w-3 h-3 stroke-1 fill-current transition-transform ${priceImpactValues.priceImpact !== undefined && priceImpactValues.priceImpact < 0 ? "rotate-180" : ""}`} />
                        <span>
                            ${localizeAmount(Math.abs(priceImpactValues.priceImpact || 0).toFixed(2), locale)}
                        </span>
                        <span className="relative -top-px">)</span>
                    </span>
                </span>
            </TooltipTrigger>
            <TooltipContent
                side="top"
                align="center"
                collisionPadding={8}
                className="w-80 max-w-[calc(100vw-1rem)] whitespace-normal bg-secondary-500! border-secondary-500! text-secondary-text! text-xs font-normal rounded-xl p-4! shadow-card"
            >
                <p className={clsx("text-primary-text font-medium text-sm flex flex-wrap items-baseline gap-x-1 mb-1", { "text-warning-foreground": priceImpactValues.highMarketPriceImpact })}>
                    <span>{t("Difference in value")}</span>
                    <span>{formatCurrency(priceImpactValues.priceImpact, locale)}</span>
                    <span className={clsx("text-secondary-text text-xs font-normal", { "text-warning-foreground": priceImpactValues.highMarketPriceImpact })}>
                        {percentage ? `(${percentage > 0 ? "+" : ""}${localizeAmount(percentage, locale)}%)` : ""}
                    </span>
                </p>
                <p>{t("The difference between the USD value you send and the USD value you receive.")}</p>
                <ul className="mt-3 space-y-2 [&>li]:gap-2 [&>li>span:last-child]:whitespace-nowrap">
                    <li className="list-none flex justify-between">
                        <span className={clsx(priceImpactValues.highMarketPriceImpact && "text-warning-foreground font-medium")}>
                            {priceImpactValues.criticalMarketPriceImpact
                                ? t("Critical price impact:")
                                : priceImpactValues.highMarketPriceImpact
                                  ? t("High price impact:")
                                  : t("Trade price impact")}
                        </span>
                        <span className="text-primary-text">{formatCurrency(priceImpactValues.marketImpact, locale)}</span>
                    </li>
                    <li className="list-none flex justify-between">
                        <span>{t("Bridge expenses")}</span>
                        <span className="text-primary-text">{formatExpense(priceImpactValues.bridgeExpenses)}</span>
                    </li>
                    <li className="list-none flex justify-between">
                        <span>{t("Layerswap fees")}</span>
                        <span className="text-primary-text">{formatExpense(priceImpactValues.layerswapFees)}</span>
                    </li>
                    {refuel && <li className="list-none flex justify-between">
                        <span>{t("Refuel")}</span>
                        <span className="text-primary-text">{formatExpense(refuel.amount_in_usd)}</span>
                    </li>}
                </ul>
                <TooltipArrow className="bg-secondary-500! fill-secondary-500!" />
            </TooltipContent>
        </Tooltip>
    </>)
}

const formatCurrency = (value: number | undefined, locale: Locale) => {
    if (value === undefined || !Number.isFinite(value)) return "—";

    const amount = Math.abs(value).toFixed(2);
    const sign = amount === "0.00" ? "" : value < 0 ? "-" : "+";
    return `${sign}$${localizeAmount(amount, locale)}`;
};
