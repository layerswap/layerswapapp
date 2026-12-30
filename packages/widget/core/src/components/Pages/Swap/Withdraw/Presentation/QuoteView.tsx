import { useTranslation } from "@layerswap/ui-kit/localization"
import {
    Accordion,
    AccordionContent,
    AccordionItem,
} from '@layerswap/ui-kit/internal';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { swapFlowTransition } from './swapFlowAnimation';
export function QuoteView({
    isOpen,
    setIsOpen,
    summary,
    details,
    animate = true,
    compact = false,
}: {
    isOpen: boolean;
    setIsOpen?: (open: boolean) => void;
    summary: ReactNode;
    details: ReactNode;
    animate?: boolean;
    compact?: boolean;
}) {
    const t = useTranslation()
    return (
        <Accordion
            type="single"
            collapsible
            className="w-full"
            value={!compact && isOpen ? 'quote' : ''}
            onValueChange={(v) => setIsOpen?.(v === 'quote')}
        >
            <AccordionItem
                value="quote"
                className="bg-secondary-500 rounded-2xl"
            >
                <div className="w-full rounded-2xl flex items-center justify-between">
                    {summary}
                </div>

                <AccordionContent className="rounded-2xl" animate={animate} transition={swapFlowTransition}>
                    {details}
                    <div className="px-3.5 pb-3">
                        <button
                            type="button"
                            data-page2-quote-disclosure
                            aria-expanded={isOpen}
                            onClick={() => setIsOpen?.(false)}
                            className="mx-auto flex items-center justify-center gap-1 text-sm text-secondary-text hover:text-primary-text"
                        >
                            <span>{t("Close details")}</span>
                            <ChevronDown className="h-3.5 w-3.5 rotate-180 transition-transform" />
                        </button>
                    </div>
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}
