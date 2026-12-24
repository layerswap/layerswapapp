import { Widget } from '../../Widget';
import TransferFAQ from '../../FAQComponent';
import Link from 'next/link';
import { LayoutTemplate, MessageSquare, Wallet, Zap } from 'lucide-react';
import Benefits from '../../Benefits';
import TransferHeader from '../../TransferHeader';
import HowItWorks from '../../HowItWorks';


const TONTransfer = () => {

    const FAQ = [
        {
            question: <span>How can I use USDT across the TON ecosystem?</span>,
            answer: <span>USDT is the main stablecoin on the TON blockchain, widely used for purchases and payments within various dApps on the network. Additionally, <Link href={'https://blog.ton.org/usdt-comes-to-ton-embrace-the-true-peer-to-peer-experience'} target='_blank' className='text-primary underline decoration-primary hover:no-underline' >USDT on TON</Link> offers low fees and instant transactions, aimed at simplifying international payments..</span>
        },
        {
            question: <span>How can I move USDC to TON?</span>,
            answer: <span>Currently USDT is the main stablecoin in the TON ecosystem. If you have USDC on other chains and want to move funds to TON, you can swap your USDC to USDT and move it to TON with just 1 transaction.</span>
        },
        {
            question: <span>From which networks can I bridge to the TON blockchain?</span>,
            answer: <span>With Layerswap you can move your funds to TON from a wide range of chains, including Arbitrum, Polygon, Optimism, Solana, and exchanges such as Coinbase, Binance, OKX.</span>
        },
        {
            question: <span>Can I swap other assets for USDT?</span>,
            answer: <span>Yes, it’s possible to swap any other supported token for USDT and vice versa.</span>
        }
    ]

    const benefits = {
        header: 'Why choose Layerswap to swap USDT to TON blockchain',
        perks: [
            {
                name: 'Minimal Fees, Fast Transfers',
                icon: <Zap className='h-9 w-9' />,
                description:
                    "Layerswap is the most affordable and efficient way to bridge or swap your assets.",
            },
            {
                name: 'Simplified Experience',
                icon: <LayoutTemplate className='h-9 w-9' />,
                description:
                    "Bridge your USDT to TON network with just a few clicks. Layerswap is committed to providing the most intuitive UX for asset transfers.",
            },
            {
                name: 'Variety of TON wallets',
                icon: <Wallet className='h-9 w-9' />,
                description:
                    "You can directly transfer USDT to any TON wallet, including the Telegram wallet or Tonkeeper.",
            },
            {
                name: 'Dedicated Assistance',
                icon: <MessageSquare className='h-9 w-9' />,
                description:
                    <span>
                        <span>Need guidance? Our team is</span> <Link href={'https://layerswap.io/help'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>here</Link> <span>to assist you with any questions or issues throughout the migration process.</span>
                    </span>
            },
        ]
    }

    const howItWorks = {
        header: '3 Simple Steps to Transfer USDT to TON Blockchain',
        firstStep: 'Fill in the transfer details - source (any supported network or exchange), asset and amount',
        secondStep: 'Connect TON wallet to autofill your address',
        thirdStep: 'Choose the transfer method (via wallet or deposit address) and click “Swap now” to initiate the transfer'
    }

    return (
        <>
            <Widget>

                <Widget.Header>
                    <TransferHeader title={<span>Transfer USDT to <span className='underline decoration-primary'>TON</span> Blockchain</span>} />
                </Widget.Header>

                <Widget.Content>

                    <Benefits benefits={benefits} />

                    <HowItWorks howItWorks={howItWorks} />

                    <div className='space-y-5'>
                        <h2 className='font-semibold !mt-16 text-xl sm:text-2xl text-primary-text' >
                            About the TON Blockchain
                        </h2>
                        <div className='rounded-lg bg-secondary-500 p-5 space-y-3 border border-secondary-500 text-secondary-text'>
                            <Link href={'https://ton.org/'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>The Open Network (TON)</Link> is a scalable Layer 1 blockchain that powers a variety of applications, including the Telegram wallet, Telegram Mini Apps, NFT marketplaces, and other decentralized apps, using Toncoin (TON) as its native token. TON is designed to offer a high-performance blockchain capable of handling mass-scale applications and transactions.
                        </div>
                    </div>

                    <TransferFAQ values={FAQ} />

                </Widget.Content>

            </Widget>
        </>
    )
}


export default TONTransfer
