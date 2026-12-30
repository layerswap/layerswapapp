import { FC, useContext, useEffect } from "react";
import { ChevronDown, Landmark } from "lucide-react";
import { AccordionContent, AccordionItem, AccordionTrigger, ImageWithFallback } from "@layerswap/ui-kit/internal";
import { NavigatableItem, NavigatableRegistrationContext } from "@/components/NavigatableList";
import { SelectItem } from "@/components/Select/Selector/SelectItem";
import type { Exchange } from "@/Models/Exchange";

export const EXCHANGE_GROUP = 'exchanges';

type ExchangeRowProps = {
    exchange: Exchange;
    index: number;
    parentIndex?: number;
    onSelect: (exchange: Exchange) => void;
};

export const ExchangeRow: FC<ExchangeRowProps> = ({ exchange, index, parentIndex, onSelect }) => {
    const nested = parentIndex !== undefined;
    return (
        <NavigatableItem
            index={index}
            parentIndex={parentIndex}
            onClick={() => onSelect(exchange)}
            className={`cursor-pointer rounded-xl outline-none ${nested ? "token-item pl-2 pr-3 hover:bg-secondary-400" : "hover:bg-secondary-500"}`}
            focusedClassName={nested ? "bg-secondary-400" : "bg-secondary-500"}
        >
            <SelectItem>
                <SelectItem.Logo imgSrc={exchange.logo} altText={`${exchange.display_name} logo`} />
                <SelectItem.Title>{exchange.display_name}</SelectItem.Title>
            </SelectItem>
        </NavigatableItem>
    );
};

type ExchangeGroupRowProps = {
    exchanges: Exchange[];
    index: number;
    isOpen: boolean;
    toggleContent: (itemName: string) => void;
    onSelect: (exchange: Exchange) => void;
};

export const ExchangeGroupRow: FC<ExchangeGroupRowProps> = ({ exchanges, index, isOpen, toggleContent, onSelect }) => {
    const registration = useContext(NavigatableRegistrationContext);

    useEffect(() => {
        if (!registration || !isOpen) return;
        registration.setChildCount(index, exchanges.length);
        return () => registration.setChildCount(index, undefined);
    }, [registration, index, isOpen, exchanges.length]);

    return (
        <AccordionItem value={EXCHANGE_GROUP}>
            <NavigatableItem
                index={index}
                onClick={() => toggleContent(EXCHANGE_GROUP)}
                className="cursor-pointer rounded-lg relative group/accordion hover:bg-secondary-500"
                focusedClassName="bg-secondary-500 is-focused"
            >
                <AccordionTrigger tabIndex={-1}>
                    <SelectItem className="accordion-item-focused bg-secondary-500 rounded-xl hover:bg-secondary-400 relative pr-7 py-2">
                        <div className="shrink-0 h-9 w-9 flex items-center justify-center rounded-md bg-secondary-300 text-primary-text">
                            <Landmark className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <SelectItem.Title>
                            <span>Exchanges</span>
                            <span className="flex items-center -space-x-1.5" aria-hidden="true">
                                {exchanges.slice(0, 3).map(exchange => (
                                    <ImageWithFallback key={exchange.name} src={exchange.logo} alt="" height="16" width="16" className="rounded-full object-contain" />
                                ))}
                            </span>
                            <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-secondary-text" aria-hidden="true" />
                        </SelectItem.Title>
                    </SelectItem>
                </AccordionTrigger>
            </NavigatableItem>
            <AccordionContent className="AccordionContent" itemsCount={exchanges.length}>
                <div className="mt-1 bg-secondary-500 rounded-xl p-2">
                    {exchanges.map((exchange, childIndex) => (
                        <ExchangeRow key={exchange.name} exchange={exchange} index={childIndex} parentIndex={index} onSelect={onSelect} />
                    ))}
                </div>
            </AccordionContent>
        </AccordionItem>
    );
};
