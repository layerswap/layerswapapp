import type { ReactNode } from 'react'
import { Content as AccordionContent } from '@radix-ui/react-accordion'
import { Accordion, AccordionItem, AccordionTrigger } from '@/components/ui/AccordionPrimitive'

export default function FaqList({ faqs }: { faqs: { question: string; answer: ReactNode }[] }) {
    return <Accordion type="single" collapsible>
        {faqs.map((faq, index) => <AccordionItem key={faq.question} value={`faq-${index}`}
            className="my-0 rounded-none border-none bg-transparent px-0">
            <AccordionTrigger className="items-start gap-4 text-base hover:no-underline" iconClassName="shrink-0 translate-y-0.5 text-secondary-text">{faq.question}</AccordionTrigger>
            <AccordionContent forceMount className="group/answer">
                <div className="invisible grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity,visibility] duration-300 ease-in-out group-data-[state=open]/answer:visible group-data-[state=open]/answer:grid-rows-[1fr] group-data-[state=open]/answer:opacity-100 motion-reduce:transition-none">
                    <div className="min-h-0 overflow-hidden"><p className="pb-4 pr-8 text-secondary-text">{faq.answer}</p></div>
                </div>
            </AccordionContent>
        </AccordionItem>)}
    </Accordion>
}
