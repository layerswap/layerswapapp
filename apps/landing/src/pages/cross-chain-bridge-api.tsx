import Link from 'next/link'
import type { ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import FaqList from '@/components/pageComponents/TransferPage/FaqList'
import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout'

const linkClass = 'font-medium text-primary-text underline underline-offset-4 hover:text-primary-100'
const chatUrl = 'https://layerswap.io/dashboard/chat'
const quickstartUrl = 'https://docs.layerswap.io/api/quickstart'

const features: { title: string; description: ReactNode }[] = [
    {
        title: '60+ chains',
        description: <>Reach EVM and non-EVM chains with the same calls, including <Link className={linkClass} href="/transfer/tron">Tron</Link>, <Link className={linkClass} href="/transfer/ton">TON</Link>, <Link className={linkClass} href="/transfer/starknet">Starknet</Link> and <Link className={linkClass} href="/transfer/bitcoin">Bitcoin</Link>. See <Link className={linkClass} href="/networks">all supported networks</Link>.</>,
    },
    {
        title: 'No API key needed',
        description: <>Get quotes, create swaps and check their status without a key. <a className={linkClass} href="https://docs.layerswap.io/get-started/api-keys">Add a key</a> to use testnet, receive webhooks and attribute swaps to your app.</>,
    },
    {
        title: 'Exchanges as a source',
        description: <>Your users can send funds straight from an exchange account. They withdraw to the swap’s deposit address, and the funds arrive on the destination chain.</>,
    },
    {
        title: 'Deposit addresses',
        description: <>Give the sender an address and an amount. They don’t need to connect a wallet. Available from EVM chains, Solana, Tron and Bitcoin. Other networks, such as TON and Starknet, need a <a className={linkClass} href="https://docs.layerswap.io/concepts/funding-methods">wallet transfer</a>.</>,
    },
    {
        title: 'Gasless deposits',
        description: <>The user signs a message and a relayer pays the source network’s gas. The cost is included in the quote. Available for <a className={linkClass} href="https://docs.layerswap.io/api/funding/gasless">supported tokens</a> on supported EVM chains.</>,
    },
]

const quoteRequest = `curl -G https://api.layerswap.io/api/v2/quote \\
  -d source_network=BASE_MAINNET \\
  -d source_token=USDC \\
  -d destination_network=ARBITRUM_MAINNET \\
  -d destination_token=USDC \\
  -d amount=100 \\
  -d use_deposit_address=true`

const quoteResponse = `{
  "data": {
    "quote": {
      "requested_amount": 100,
      "receive_amount": 99.99085,
      "blockchain_fee": 0.003151,
      "service_fee": 0.006,
      "total_fee": 0.009151,
      "avg_completion_time": "00:00:04.1558398"
    }
  }
}`

const createRequest = `curl https://api.layerswap.io/api/v2/swaps \\
  -H "Content-Type: application/json" \\
  -d '{
    "source_network": "BASE_MAINNET",
    "source_token": "USDC",
    "destination_network": "ARBITRUM_MAINNET",
    "destination_token": "USDC",
    "amount": 100,
    "destination_address": "0xYourArbitrumAddress",
    "refund_address": "0xYourBaseAddress",
    "use_deposit_address": true
  }'`

const statusRequest = 'curl https://api.layerswap.io/api/v2/swaps/SWAP_ID'

const steps: { title: string; description: ReactNode; code: { label: string; text: string }[] }[] = [
    {
        title: 'Get a quote',
        description: <>See the fees, the amount received and the average completion time before you commit to anything. In December 2026, this quote showed about $0.01 in fees and an average time of 4 seconds.</>,
        code: [{ label: 'Quote request', text: quoteRequest }, { label: 'Sample response, shortened', text: quoteResponse }],
    },
    {
        title: 'Create the swap',
        description: <>Use your own addresses. The response includes the swap’s <Code>id</Code> and a deposit action, whose <Code>to_address</Code> is where the sender sends the funds. A swap expires if no deposit arrives within 6 hours.</>,
        code: [{ label: 'Create swap request', text: createRequest }],
    },
    {
        title: 'Check the status',
        description: <>Replace <Code>SWAP_ID</Code> with the <Code>id</Code> from the last call. The status starts at <Code>user_transfer_pending</Code> and ends at <Code>completed</Code> once the funds are delivered.</>,
        code: [{ label: 'Status request', text: statusRequest }],
    },
]

const faqs: { question: string; answer: ReactNode }[] = [
    {
        question: 'Do I need an API key?',
        answer: <>Not for mainnet. You need <a className={linkClass} href="https://docs.layerswap.io/get-started/api-keys">a key</a> for testnet, webhooks, the TypeScript SDK and attributing swaps to your app.</>,
    },
    {
        question: 'What does a transfer cost?',
        answer: <>A Layerswap fee that depends on the route, plus network costs. The quote shows both before you create a swap. In December 2026, sending 100 USDC from Base to Arbitrum cost about $0.01. See <a className={linkClass} href="https://docs.layerswap.io/concepts/fees">how fees work</a>.</>,
    },
    {
        question: 'How long does a transfer take?',
        answer: <>Direct routes typically complete in seconds. Routes that also use an external bridge, such as CCTP, can take around 20 minutes. Each quote includes the average time.</>,
    },
    {
        question: 'What happens if a transfer can’t be completed?',
        answer: <>Layerswap may retry it, then refund the source token to your refund address, minus gas. See <a className={linkClass} href="https://docs.layerswap.io/concepts/refunds">how refunds work</a>.</>,
    },
]

const resources = [
    { label: 'API documentation', href: 'https://docs.layerswap.io/api/overview', description: 'Guides for every funding method, webhooks and errors, plus the full endpoint reference.' },
    { label: 'OpenAPI spec', href: 'https://api.layerswap.io/swagger/v2/swagger.json', description: 'Generate a client or import the API into your tools.' },
    { label: 'TypeScript SDK', href: 'https://github.com/layerswap/layerswap-sdk', description: 'A typed client with no dependencies. Unlike the API itself, the SDK requires an API key.' },
    { label: 'Widget Playground', href: 'https://playground.layerswap.io/', description: 'Prefer a ready-made UI? Configure the Layerswap widget and add it to your app.' },
]

function Code({ children }: { children: ReactNode }) {
    return <code className="break-words font-mono text-sm text-primary-text">{children}</code>
}

// Splits curl and JSON samples into tokens. Odd positions are the matches.
const codeTokens = /("[^"]*"|https?:\/\/[^\s\\]+|\w+(?==)|-[A-Za-z]\b|\bcurl\b|\btrue\b|\b\d[\d.]*\b|\b[A-Z][A-Z_]+\b)/

function tokenClass(token: string, next: string) {
    if (token.startsWith('"')) return next.startsWith(':') ? 'hljs-attr' : 'hljs-string'
    if (token.startsWith('http')) return 'hljs-type'
    if (token.startsWith('-')) return 'hljs-variable'
    if (token === 'curl') return 'hljs-keyword'
    if (token === 'true') return 'hljs-literal'
    if (next.startsWith('=')) return 'hljs-attr'
    return /^\d/.test(token) ? 'hljs-number' : 'hljs-string'
}

function CodeBlock({ label, text }: { label: string; text: string }) {
    const parts = text.split(codeTokens)
    return <figure className="overflow-hidden rounded-2xl bg-secondary-500 ring-1 ring-primary-text/5">
        <figcaption className="border-b border-secondary-300 px-4 py-3 text-sm font-medium text-secondary-text md:px-6">{label}</figcaption>
        <pre tabIndex={0} aria-label={label} className="styled-scroll overflow-x-auto p-4 font-mono text-sm leading-6 text-secondary-text md:p-6"><code>{parts.map((part, index) => index % 2
            ? <span key={index} className={tokenClass(part, parts[index + 1])}>{part}</span>
            : part)}</code></pre>
    </figure>
}

export default function CrossChainBridgeApi() {
    return <TransferLayout canonicalUrl="https://layerswap.io/api" metadata={{
        title: 'Cross-Chain Bridge API | Layerswap',
        description: 'Add cross-chain transfers to your app with the Layerswap bridge API. 60+ chains, deposit addresses, exchange withdrawals and gasless deposits. No API key needed.',
    }}>
        <main>
            <section className="pb-16 pt-12 lg:pb-24 lg:pt-20" aria-labelledby="api-heading">
                <div className="mx-auto w-full max-w-356 px-4 md:px-8">
                    <h1 id="api-heading" className="max-w-3xl text-balance text-4xl font-semibold tracking-tight md:text-6xl">Cross-chain bridge API</h1>
                    <p className="mt-6 max-w-xl text-pretty text-lg text-secondary-text">Quote, create and track transfers across 60+ chains from your own app, with one REST API.</p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        <a href={quickstartUrl} data-telemetry-action="read_docs" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary-500 px-5 py-3 font-medium text-primary-buttonTextColor transition duration-200 hover:brightness-125">Read the quickstart</a>
                        <a href={chatUrl} data-telemetry-action="chat_with_us" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-secondary-300 px-5 py-3 font-medium text-primary-text transition duration-200 hover:brightness-125">Chat with us</a>
                    </div>
                </div>
            </section>
            <section className="border-t border-secondary-300 py-16 md:py-24" aria-labelledby="features-heading">
                <div className="mx-auto grid w-full max-w-356 gap-10 px-4 md:px-8 lg:grid-cols-3 lg:gap-24">
                    <h2 id="features-heading" className="text-balance text-4xl font-semibold tracking-tight">What the API gives you</h2>
                    <dl className="grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:col-span-2">
                        {features.map(feature => <div key={feature.title} className="space-y-2 sm:first:col-span-2">
                            <dt className="text-lg font-semibold">{feature.title}</dt>
                            <dd className="text-pretty text-secondary-text">{feature.description}</dd>
                        </div>)}
                    </dl>
                </div>
            </section>
            <section id="example" className="scroll-mt-14 border-t border-secondary-300 py-16 md:py-24" aria-labelledby="example-heading">
                <div className="mx-auto w-full max-w-356 px-4 md:px-8">
                    <div className="max-w-xl">
                        <h2 id="example-heading" className="text-balance text-4xl font-semibold tracking-tight">Bridge USDC in three calls</h2>
                        <p className="mt-4 text-pretty text-lg text-secondary-text">Send 100 USDC from Base to Arbitrum using a deposit address. These calls run on mainnet and work without a key.</p>
                    </div>
                    <ol className="mt-12 space-y-12 md:mt-16 md:space-y-16">
                        {steps.map((step, index) => <li key={step.title} className="grid gap-6 lg:grid-cols-3 lg:gap-24">
                            <div>
                                <h3 className="text-lg font-semibold"><span className="font-mono text-sm text-secondary-text">{index + 1}.</span> {step.title}</h3>
                                <p className="mt-2 text-pretty text-secondary-text">{step.description}</p>
                            </div>
                            <div className="min-w-0 space-y-4 lg:col-span-2">
                                {step.code.map(block => <CodeBlock key={block.label} {...block} />)}
                            </div>
                        </li>)}
                    </ol>
                </div>
            </section>
            <section className="border-t border-secondary-300 py-16 md:py-24" aria-labelledby="faq-heading">
                <div className="mx-auto grid w-full max-w-356 gap-10 px-4 md:px-8 lg:grid-cols-3 lg:gap-24">
                    <h2 id="faq-heading" className="text-balance text-4xl font-semibold tracking-tight">Questions</h2>
                    <div className="lg:col-span-2"><FaqList faqs={faqs} /></div>
                </div>
            </section>
            <section className="border-t border-secondary-300 py-16 md:py-24" aria-labelledby="resources-heading">
                <div className="mx-auto grid w-full max-w-356 gap-10 px-4 md:px-8 lg:grid-cols-3 lg:gap-24">
                    <h2 id="resources-heading" className="text-balance text-4xl font-semibold tracking-tight">Start building</h2>
                    <ul className="grid gap-x-12 gap-y-10 sm:grid-cols-2 lg:col-span-2">
                        {resources.map(resource => <li key={resource.href} className="space-y-2">
                            <a href={resource.href} className="inline-flex items-center gap-1 text-lg font-semibold hover:text-primary-100">{resource.label}<ArrowUpRight className="size-4" aria-hidden="true" /></a>
                            <p className="text-pretty text-secondary-text">{resource.description}</p>
                        </li>)}
                    </ul>
                </div>
            </section>
        </main>
    </TransferLayout>
}
