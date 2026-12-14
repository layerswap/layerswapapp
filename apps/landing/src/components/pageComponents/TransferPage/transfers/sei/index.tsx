import { Widget } from '../../Widget';
import TransferFAQ from '../../FAQComponent';
import { LayoutTemplate, MessageSquare, Zap } from 'lucide-react';
import Benefits from '../../Benefits';
import TransferHeader from '../../TransferHeader';
import HowItWorks from '../../HowItWorks';
import Head from 'next/head';

const SeiTransfer = () => {

    const FAQ = [
        {
            question: <span>Why is it recommended to migrate USDC.n to USDC on the Sei network? </span>,
            answer: <span>USDC.n on Sei is the bridged version of USDC created by Noble and transferred through IBC. In contrast, native USDC is the official form of USDC issued by Circle directly on Sei. It’s backed by highly liquid cash and cash-equivalent assets, redeemable  1:1 for U.S. dollars and compatible with CCTP.</span>
        },
        {
            question: <span>Can I bridge USDC.n from Sei to other chains?</span>,
            answer: <span>Yes, with Layerswap you can send USDC.n from Sei and get other forms of USDC including native USDC on other chains (e.g: transfer USDC.n from Sei and receive USDC.e on Arbitrum One).</span>
        },
        {
            question: <span>Can I swap USDC.n for other assets?</span>,
            answer: <span>Yes, you can swap USDC.n for other assets if you’re bridging cross-chain. Easily swap USDC.n on Sei to other stablecoins (e.g: USDT, DAI, USDC) on other chains. For example, bridge USDC.n from Sei to DAI on Starknet.</span>
        },
        {
            question: <span>How long do transactions usually take?</span>,
            answer: <span>Transactions typically take up to 1 minute to complete. You’ll be able to see the estimated time displayed on the initial page once you have entered the transaction details.</span>
        }
    ]

    const benefits = {
        header: 'Migrating USDC.n to USDC on Sei',
        perks: [
            {
                name: 'Minimal Fees and Fast Transfers',
                icon: <Zap className='h-9 w-9' />,
                description:
                    "Experience fast, affordable transfers with ease.",
            },
            {
                name: 'Simple Experience',
                icon: <LayoutTemplate className='h-9 w-9' />,
                description:
                    "Swap your USDC.n to USDC on Sei with just a few clicks. We're committed to providing a user-friendly transaction process.",
            },
            {
                name: 'Dedicated Assistance',
                icon: <MessageSquare className='h-9 w-9' />,
                description:
                    "Get personalized support with any questions or issues you might encounter along the way.",
            },
        ]
    }

    const howItWorks = {
        header: '3 Simple Steps to Migrate USDC.n to Native USDC on Sei',
        firstStep: 'Fill in the transfer details: your Sei address and USDC.n amount',
        secondStep: 'Connect your wallet to Layerswap',
        thirdStep: 'Click “Send from wallet” to initiate the transfer'
    }

    return (
        <>
            <Widget>

                <Widget.Header>
                    <TransferHeader title={<span>Swap USDC.n to Native USDC on <span className='underline decoration-primary'>Sei</span></span>} />
                </Widget.Header>

                <Widget.Content>

                    <Benefits benefits={benefits} />

                    <HowItWorks howItWorks={howItWorks} />

                    <TransferFAQ values={FAQ} />

                </Widget.Content>

            </Widget>
        </>
    )
}


export default SeiTransfer