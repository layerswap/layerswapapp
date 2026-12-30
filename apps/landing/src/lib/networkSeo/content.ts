import { bridgeNetworks, type BridgeFAQ, type BridgeSection } from '../../content/bridgeNetworks'
import type { NetworkPage } from './catalogue'
import { listWithMore, type BridgeRoute, type NetworkRoutes, type RouteFacts } from './routes'

type Editorial = {
    name?: string
    description?: string
    introduction?: string
    walletNote?: string
    sections?: BridgeSection[]
    faqs?: BridgeFAQ[]
    resources?: { label: string; href: string }[]
}

const editorial: Record<string, Editorial> = {
    ...Object.fromEntries(bridgeNetworks.map(network => [network.networkId, network])),
    SOLANA_MAINNET: {
        walletNote: 'Use the Solana receiving address from a Solana-compatible wallet, such as Phantom, Solflare, or Glow.',
        sections: [{
            title: 'About Solana',
            paragraphs: ['Solana is a layer-1 blockchain used by decentralized applications, including DeFi, gaming, and NFT platforms. SOL is its native token. Check the selected token and receiving network before transferring.'],
        }],
        faqs: [{
            question: 'How can I get SOL for network fees?',
            requiresDirection: 'to',
            answer: 'Check the available destination tokens in the widget. If your selected route offers Refuel, review that option to receive gas funds along with your transfer. Availability depends on the route.',
        }],
        resources: [{ label: 'Solana website', href: 'https://solana.com/' }, { label: 'Phantom wallet', href: 'https://phantom.app/' }],
    },
    TON_MAINNET: {
        walletNote: 'Use a receiving address on The Open Network from a TON-compatible wallet, such as Tonkeeper. Confirm the selected network in your wallet before transferring.',
        sections: [{
            title: 'About the TON blockchain',
            paragraphs: ['The Open Network (TON) is a layer-1 blockchain used by wallets, Telegram Mini Apps, NFT marketplaces, and other decentralized applications. Toncoin (TON) is its native token.'],
        }, {
            title: 'Transfer USDT to TON',
            requiresDirection: 'to',
            paragraphs: ['When transferring USDT to TON, select the TON version of the token in the widget and review the available source and quote. Token availability can change.'],
        }],
        resources: [{ label: 'The Open Network website', href: 'https://ton.org/' }, { label: 'USDT on TON', href: 'https://blog.ton.org/usdt-comes-to-ton-embrace-the-true-peer-to-peer-experience' }],
    },
}

function dollars(value: number) {
    return value < 0.01 ? 'less than $0.01' : `$${value.toFixed(2)}`
}

function duration(seconds: number) {
    if (seconds < 45) return 'under a minute'
    if (seconds >= 86400) return 'over a day'
    return seconds < 90 ? 'about a minute' : `about ${Math.round(seconds / 60)} minutes`
}

function factTexts({ symbol, peer, fee, largeFee, seconds, minimum }: RouteFacts) {
    const day = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    return {
        intro: `A $100 ${symbol} transfer from ${peer} costs ${fee < 0.01 ? '' : 'about '}${dollars(fee)} and takes ${duration(seconds)}.`,
        cost: `A $100 ${symbol} transfer from ${peer} costs ${dollars(fee)}${largeFee === null ? '' : `, and a $1,000 one costs ${dollars(largeFee)}`}, as of ${day}.${minimum >= 1 ? ` The minimum is about $${Math.ceil(minimum)}.` : ''} Fees change, so check the widget before you send.`,
        time: `${symbol} transfers from ${peer} usually take ${duration(seconds)}.`,
    }
}

function tokensAnswer(network: NetworkPage, name: string, { groups }: NetworkRoutes) {
    const tokens = network.tokens.filter(token => token.canReceive).map(token => token.symbol)
    const list = (symbols: string[], count: number) => listWithMore(symbols.slice(0, 3), count - Math.min(symbols.length, 3), 'token', 'conjunction')
    const only = tokens.length === 1 ? 'only ' : ''
    const own = `You can ${only}receive ${list(tokens, tokens.length)} on ${name}`
    const route = groups.find(group => group.direction === 'to')?.routes[0]
    if (!route) return `${own}.`
    const others = only && route.tokenCount > 1 ? ', but you can send other tokens too' : ''
    return `${own}${others}. From ${route.from.name}, you can send ${list(route.tokens.map(token => token.symbol), route.tokenCount)}.`
}

function pageDescription(heading: string) {
    return `${heading} with Layerswap. Explore supported tokens, check transfer availability, and review your route, fees, and receiving amount before sending.`
}

export function networkPageContent(network: NetworkPage, routes: NetworkRoutes = { groups: [] }, facts: RouteFacts | null = null) {
    const copy = editorial[network.id] || {}
    const name = copy.name || network.name
    const direction = !network.canReceive && network.canSend ? 'from' : 'to'
    const walletNote = !network.canReceive && network.canSend
        ? `Use a wallet compatible with ${name} to send your tokens. Use a receiving address compatible with the destination network you select in the widget.`
        : copy.walletNote || `Use a wallet and receiving address compatible with ${name}. Check the network selected in your wallet before transferring.`
    const texts = facts && factTexts(facts)
    const genericFaqs = [
        {
            question: `How do I bridge ${direction} ${name} with Layerswap?`,
            answer: `Select ${name} as the ${direction === 'to' ? 'destination' : 'source'}, then choose a supported route, tokens, and amount. Enter the receiving address, review the quote, and follow the deposit instructions in the widget.`,
        },
        { question: `Which tokens can I bridge on ${name}?`, answer: network.canReceive ? tokensAnswer(network, name, routes) : 'The supported-token table shows the catalogue and transfer directions at the last page refresh. Select a route and amount in the widget to confirm current availability and the exact token you will receive.' },
        { question: `Which wallet should I use for ${name}?`, answer: walletNote },
        { question: `What does a ${name} bridge transfer cost?`, answer: texts?.cost ?? 'Fees depend on the route, tokens, and amount. Review the current quote and amount received in the widget before proceeding, along with any transaction or withdrawal fee charged by the service you send from.' },
        { question: `How long does bridging ${direction} ${name} take?`, answer: texts?.time ?? 'Use the estimate shown for your selected route in the widget. Completion depends on the source deposit, network confirmations, and current route availability.' },
    ]
    const isAvailable = ({ requiresDirection }: { requiresDirection?: 'to' | 'from' }) => (
        !requiresDirection || (requiresDirection === 'to' ? network.canReceive : network.canSend)
    )
    const heading = `Bridge ${direction} ${name}`
    const bidirectional = network.canSend && network.canReceive
    const questions = new Set(genericFaqs.map(faq => faq.question))
    return {
        name,
        direction,
        heading,
        title: `${name} Bridge | How to Bridge ${direction} ${name} | Layerswap`,
        description: (bidirectional && copy.description) || pageDescription(heading),
        intro: texts?.intro ?? null,
        overview: (bidirectional && copy.introduction) || null,
        sections: (copy.sections || []).filter(isAvailable),
        faqs: [...genericFaqs, ...(copy.faqs || []).filter(faq => isAvailable(faq) && !questions.has(faq.question))],
        resources: copy.resources || [],
    }
}

export type NetworkPageContent = ReturnType<typeof networkPageContent>

export function bridgePageContent(network: NetworkPage, routes: NetworkRoutes, facts: RouteFacts | null, { from, to }: BridgeRoute): NetworkPageContent {
    const content = networkPageContent(network, routes, facts)
    const token = from.symbol === to.symbol ? `${from.symbol} ` : ''
    const heading = `Bridge ${token}from ${from.name} to ${content.name}`
    return {
        ...content,
        heading,
        title: `${heading} | Layerswap`,
        description: pageDescription(heading),
        overview: null,
        sections: [],
        resources: [],
    }
}
