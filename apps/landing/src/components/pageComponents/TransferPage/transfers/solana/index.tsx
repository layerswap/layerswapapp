import { Widget } from '../../Widget';
import TransferFAQ from '../../FAQComponent';
import Link from 'next/link';
import Benefits from '../../Benefits';
import { LayoutTemplate, MessageSquare, Wallet, Waypoints, Zap } from 'lucide-react';
import TransferHeader from '../../TransferHeader';
import HowItWorks from '../../HowItWorks';

const SolanaTransfer = () => {

    const FAQ = [
        {
            question: <span>What tokens can I transfer to Solana using Layerswap?</span>,
            answer: <span>You have the flexibility to transfer USDC and USDT to the Solana blockchain from any chain or exchange. Additionally, you can swap USDC to USDT while transferring (e.g:  send USDC from another chain and receive USDT on Solana).</span>
        },
        {
            question: <span>From which networks can I bridge to the Solana blockchain?</span>,
            answer: <span>You can bridge funds to the Solana blockchain from all supported networks such as zkSync Era, Starknet, TON, Scroll, and CEXes available on Layerswap.</span>
        },
        {
            question: <span>How to get $SOL on Solana?</span>,
            answer: <span>If you need SOL to cover gas fees for on-chain activities on Solana, you can use the Refuel option in Layerswap. While transferring USDT or USDC to Solana, you can enable “Refuel” and automatically convert a small portion of your assets into SOL.</span>
        },
        {
            question: <span>How can I transfer assets from Solana?</span>,
            answer: <span>You can move funds from Solana to various blockchains,rollups and exchanges via Layerswap. Simply choose the destination network and asset, connect a Solana wallet and initiate the transfer. </span>
        }
    ]

    const benefits = {
        header: 'Easily Bridge Tokens to Solana Blockchain via Layerswap',
        perks: [
            {
                name: 'Minimal Fees and Fast Transfers',
                icon: <Zap className='h-9 w-9' />,
                description:
                    <span>Experience fast, affordable transfers with ease.</span>,
            },
            {
                name: 'Wide Range of Chains',
                icon: <Waypoints className='h-9 w-9' />,
                description:
                    <span>Smoothly transfer your assets from any blockchain and rollup to the Solana network.</span>,
            },
            {
                name: 'Variety of Solana wallets',
                icon: <Wallet className='h-9 w-9' />,
                description:
                    <span>Layerswap supports all wallets in the Solana ecosystem. You can directly transfer your tokens to  <Link href={'https://phantom.app/'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>Phantom</Link>, <Link href={'https://solflare.com/'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>Solflare</Link>, <Link href={'https://glow.app/'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>Glow</Link> or any wallet on the Solana network.</span>,
            },
            {
                name: 'Simple Experience',
                icon: <LayoutTemplate className='h-9 w-9' />,
                description:
                    <span>Effortlessly transfer assets with just a few clicks. We're committed to providing a user-friendly transaction process.</span>,
            },
            {
                name: 'Dedicated Assistance',
                icon: <MessageSquare className='h-9 w-9' />,
                description:
                    <span>Get personalized and fast support throughout your transaction process. We're here, ready to help with any questions or issues you might encounter along the way.</span>,
            },
        ]
    }

    const howItWorks = {
        header: '3 Simple Steps to Transfer Assets to Solana Blockchain',
        firstStep: 'Select any supported network and asset, fill in the amount',
        secondStep: 'Connect a Solana wallet (Phantom, Solflare, Glow, etc.) to autofill your address',
        thirdStep: 'Choose the transfer method (via wallet or deposit address), and click “Swap now” to initiate the transfer'
    }

    return (
        <>
            <Widget>

                <Widget.Header>
                    <TransferHeader title={<span>How to Bridge To <span className='underline decoration-primary'>Solana</span></span>} />
                </Widget.Header>

                <Widget.Content>

                    <Benefits benefits={benefits} />

                    <HowItWorks howItWorks={howItWorks} />

                    <div className='space-y-5'>
                        <h2 className='font-semibold !mt-16 text-xl sm:text-2xl text-primary-text' >
                            What is Solana Blockchain?
                        </h2>
                        <div className='rounded-lg bg-secondary-500 p-5 space-y-3 border border-secondary-500 text-secondary-text'>
                            <Link href={'https://solana.com/'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>Solana</Link> is a high-performance layer-1 blockchain designed  for hosting scalable, decentralized applications, using <Link href={'https://www.coindesk.com/price/solana/'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>Solana (SOL)</Link> as its native token. It excels in processing speed and low transaction costs, thanks to its innovative proof-of-stake and proof-of-history consensus mechanisms. The Solana ecosystem powers a wide range of dApps such as decentralized exchanges, data streaming services, DeFi, gaming and NFT platforms.
                        </div>
                    </div>

                    <TransferFAQ values={FAQ} />

                </Widget.Content>

            </Widget>
        </>
    )
}


export default SolanaTransfer