import { bridgeNetworks, type BridgeFAQ, type BridgeSection } from '../../content/bridgeNetworks'
import type { NetworkPage } from './catalogue'

type Editorial = {
    name?: string
    description?: string
    introduction?: string
    walletNote?: string
    sections?: BridgeSection[]
    faqs?: BridgeFAQ[]
    resources?: { label: string; href: string }[]
}

// These enrich selected pages; every other network works without an entry.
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

export function networkPageContent(network: NetworkPage) {
    const copy = editorial[network.id] || {}
    const name = copy.name || network.name
    const direction = !network.canReceive && network.canSend ? 'from' : 'to'
    const available = network.canSend || network.canReceive
    const walletNote = !network.canReceive && network.canSend
        ? `Use a wallet compatible with ${name} to send your tokens. Use a receiving address compatible with the destination network you select in the widget.`
        : copy.walletNote || `Use a wallet and receiving address compatible with ${name}. Check the network selected in your wallet before transferring.`
    const genericFaqs = [
        {
            question: `How do I bridge ${direction} ${name} with Layerswap?`,
            answer: available
                ? `Select ${name} as the ${direction === 'to' ? 'destination' : 'source'}, then choose a supported route, tokens, and amount. Enter the receiving address, review the quote, and follow the deposit instructions in the widget.`
                : `Transfers involving ${name} are currently unavailable. Check back for availability before sending funds.`,
        },
        { question: `Which tokens can I bridge on ${name}?`, answer: 'The supported-token table shows the catalogue and transfer directions at the last page refresh. Select a route and amount in the widget to confirm current availability and the exact token you will receive.' },
        { question: `Which wallet should I use for ${name}?`, answer: walletNote },
        { question: `What does a ${name} bridge transfer cost?`, answer: 'Fees depend on the route, tokens, and amount. Review the current quote and amount received in the widget before proceeding, along with any transaction or withdrawal fee charged by the service you send from.' },
        { question: `How long does bridging ${direction} ${name} take?`, answer: 'Use the estimate shown for your selected route in the widget. Completion depends on the source deposit, network confirmations, and current route availability.' },
    ]
    // Directional editorial copy must match availability even if its question
    // differs from the generated one (e.g. "to" vs "from").
    const isAvailable = ({ requiresDirection }: { requiresDirection?: 'to' | 'from' }) => (
        !requiresDirection || (requiresDirection === 'to' ? network.canReceive : network.canSend)
    )
    const bidirectional = network.canSend && network.canReceive
    const questions = new Set(genericFaqs.map(faq => faq.question))
    return {
        name,
        direction,
        title: `${name} Bridge | How to Bridge ${direction} ${name} | Layerswap`,
        // Reviewed overviews describe both directions; use current-data copy
        // when only one direction (or neither) is available.
        description: !available ? `Explore ${name} bridge tokens and guides on Layerswap. Transfers are currently unavailable; check back for availability.`
            : (bidirectional && copy.description) || `Bridge ${direction} ${name} with Layerswap. Explore supported tokens, check transfer availability, and review your route, fees, and receiving amount before sending.`,
        introduction: !available ? `Transfers to and from ${name} are currently unavailable. Check back for availability before sending funds.`
            : (bidirectional && copy.introduction) || `Use Layerswap to move supported assets ${direction} ${name}. Choose your tokens and amount, then review the available route and quote in the bridge widget.`,
        // A network's own reviewed overview, shown in its guide section.
        overview: (available && bidirectional && copy.introduction) || null,
        walletNote,
        sections: (copy.sections || []).filter(isAvailable),
        faqs: [...genericFaqs, ...(copy.faqs || []).filter(faq => isAvailable(faq) && !questions.has(faq.question))],
        resources: copy.resources || [],
    }
}

export type NetworkPageContent = ReturnType<typeof networkPageContent>
