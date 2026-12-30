import { useTranslation } from "@layerswap/ui-kit/localization"
import { NetworkRoute, Token } from "@layerswap/widget-types";
import { Info } from "lucide-react";
import { ExtendedAddress } from "@layerswap/ui-kit/internal";
import { formatUsd } from "@/components/utils/formatUsdAmount";
import { TokenBalance } from "@layerswap/widget-types";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@layerswap/ui-kit/internal";
import { Tooltip, TooltipContent, TooltipTrigger } from "@layerswap/ui-kit/internal";
import { ImageWithFallback } from "@layerswap/ui-kit/internal";

type TokenTitleWithBalanceProps = {
    item: Token;
    route: NetworkRoute;
    tokenbalance?: TokenBalance;
    usdAmount?: number;
}

export const TokenInfoIcon = ({ item, route, className }: { item: Token, route: NetworkRoute, className?: string }) => {
    const [isPopoverOpen, setIsPopoverOpen] = useState(false);
    const [isTooltipOpen, setIsTooltipOpen] = useState(false);

    return (
        <div className={className} data-popover-open={isPopoverOpen} data-tooltip-open={isTooltipOpen}>
            {item.contract ? (
                <ExtendedAddress
                    network={item.contract ? route : undefined}
                    isForCurrency
                    showDetails
                    address={item.contract}
                    logo={item.logo}
                    title={item.asset}
                    description={item.display_asset}
                    onPopoverOpenChange={setIsPopoverOpen}
                    onTooltipOpenChange={setIsTooltipOpen}
                >
                    <TokenInfoTrigger item={item} isPopoverOpen={isPopoverOpen} isTooltipOpen={isTooltipOpen} />
                </ExtendedAddress>
            ) : (
                <NativeTokenTitle
                    item={item}
                    route={route}
                    isPopoverOpen={isPopoverOpen}
                    isTooltipOpen={isTooltipOpen}
                    onPopoverOpenChange={setIsPopoverOpen}
                    onTooltipOpenChange={setIsTooltipOpen}
                />
            )}
        </div>
    );
};

export const TokenTitleWithBalance = ({ item, route, tokenbalance, usdAmount }: TokenTitleWithBalanceProps) => {
    const hasAmount = !!(tokenbalance && Number(tokenbalance?.amount) > 0 && Number(usdAmount) > 0);
    return (
        <div className="flex items-center gap-2 justify-between w-full min-w-0">
            <div className="flex items-center gap-2 py-px min-w-0 flex-1 overflow-hidden">
                <p className="shrink-0">
                    {item.asset}
                </p>
                <TokenInfoIcon
                    item={item}
                    route={route}
                    className={`hidden xs:block min-w-0 overflow-hidden ${hasAmount ? "max-w-[90px]" : ""} transition-all duration-300 opacity-0 group-hover:opacity-100 data-[popover-open=true]:opacity-100 data-[tooltip-open=true]:opacity-100 data-[popover-open=true]:delay-0 data-[tooltip-open=true]:delay-0 group-hover:delay-225 pointer-events-none group-hover:pointer-events-auto data-[popover-open=true]:pointer-events-auto data-[tooltip-open=true]:pointer-events-auto`}
                />
            </div>
            {hasAmount && (
                <div className="text-primary-text text-lg leading-[22px] font-medium shrink-0">{formatUsd(usdAmount)}</div>
            )}
        </div>
    );
};
type TokenInfoTriggerProps = {
    item: Token;
    isPopoverOpen?: boolean;
    isTooltipOpen?: boolean;
}
const TokenInfoTrigger = ({ item, isPopoverOpen, isTooltipOpen }: TokenInfoTriggerProps) => {
    return (
        <span className="flex items-center gap-1 text-secondary-text cursor-pointer hover:text-primary-text data-[popover-open=true] data-[tooltip-open=true] text-xs pr-2" data-popover-open={isPopoverOpen} data-tooltip-open={isTooltipOpen}>
            <p className="truncate min-w-0">
                <span>•</span> <span>{item.display_asset || item.asset}</span>
            </p>
            <Info className="h-3 w-3 shrink-0" />
        </span>
    )
}

type NativeTokenTitleProps = {
    item: Token;
    route: NetworkRoute;
    onTooltipOpenChange?: (open: boolean) => void;
    onPopoverOpenChange?: (open: boolean) => void;
    iconOnly?: boolean;
    isPopoverOpen?: boolean;
    isTooltipOpen?: boolean;
}

const NativeTokenTitle = ({ item, route, onTooltipOpenChange, onPopoverOpenChange, isPopoverOpen, isTooltipOpen }: NativeTokenTitleProps) => {
    const t = useTranslation();
    return (
        <div onClick={(e) => e.stopPropagation()}>
            <Popover open={isPopoverOpen} onOpenChange={onPopoverOpenChange} modal={true}>
                <PopoverTrigger asChild>
                    <div>
                        <Tooltip onOpenChange={onTooltipOpenChange}>
                            <TooltipTrigger asChild>
                                <span>
                                    <TokenInfoTrigger
                                        item={item}
                                        isPopoverOpen={isPopoverOpen}
                                        isTooltipOpen={isTooltipOpen}
                                    />
                                </span>
                            </TooltipTrigger>
                            <TooltipContent side="bottom" className="pointer-events-none">
                                <p>{t("View token details")}</p>
                            </TooltipContent>
                        </Tooltip>
                    </div>
                </PopoverTrigger>
                <PopoverContent
                    className="w-auto p-3 min-w-72 flex flex-col gap-3 items-stretch rounded-2xl! bg-secondary-500!"
                    side="top"
                    avoidCollisions={true}
                    collisionPadding={8}
                    sticky="always"
                >
                    <div>
                        <div className="flex items-center gap-3">
                            <ImageWithFallback
                                src={item.logo}
                                alt={item.asset}
                                height="40"
                                width="40"
                                loading="eager"
                                fetchPriority="high"
                                className="rounded-full object-contain shrink-0 h-10 w-10"
                            />
                            <div className="flex-1 font-medium">
                                <h3 className="text-base leading-5 text-primary-text">{item.asset}</h3>
                                <p className="text-sm leading-[18px] text-secondary-text">{item.display_asset}</p>
                            </div>
                        </div>
                        <hr className="border rounded-full border-secondary-400 mt-2" />
                    </div>

                    <p className="text-secondary-text text-sm leading-5 break-all text-left font-mono">
                        {route.display_name} <span>{item.asset}</span>{t("native coin")}
                    </p>
                </PopoverContent>
            </Popover>
        </div>
    );
};
