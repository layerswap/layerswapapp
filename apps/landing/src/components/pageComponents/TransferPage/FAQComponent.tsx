import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/AccordionPrimitive"
import { FC } from "react"

type Props = {
    values: { question: React.ReactNode, answer: React.ReactNode }[]
}

const TransferFAQ: FC<Props> = ({ values }) => {
    return (
        <div className='space-y-5 text-primary-text'>
            <h2 className='font-semibold text-2xl' >
                Frequently asked questions
            </h2>
            <Accordion type="single" collapsible className="w-full">
                {
                    values.map((faq, index) => (
                        <AccordionItem key={index} value={`item-${index}`}>
                            <AccordionTrigger>{faq.question}</AccordionTrigger>
                            {/* Keep answers in server HTML; CSS hides closed panels from sight and keyboard navigation. */}
                            <AccordionContent forceMount className="data-[state=closed]:hidden">
                                {faq.answer}
                            </AccordionContent>
                        </AccordionItem>
                    ))
                }
            </Accordion>
        </div>
    )
}

export default TransferFAQ
