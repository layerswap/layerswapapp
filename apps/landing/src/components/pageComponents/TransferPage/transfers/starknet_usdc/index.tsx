import { Widget } from '../../Widget';
import Link from 'next/link';
import TransferFAQ from '../../FAQComponent';
import { LayoutTemplate, MessageSquare, SquareStack, Zap } from 'lucide-react';
import Benefits from '../../Benefits';
import TransferHeader from '../../TransferHeader';
import HowItWorks from '../../HowItWorks';

const StarknetTransfer = () => {

    const FAQ = [
        {
            question: <span>What is the difference between USDC.e and native USDC on Starknet? </span>,
            answer: <span><Link href={'https://www.circle.com/blog/native-usdc-cctp-v2-are-coming-to-starknet-what-you-need-to-know#:~:text=Bridged%20vs.%20Native%20USDC'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>USDC.e is the bridged version of USDC.</Link> Starknet currently supports bridged USDC (USDC.e), which comes from Ethereum via StarkGate. Native USDC is issued by <Link href={'https://www.circle.com/usdc'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>Circle</Link>, providing stronger security and lower risk.</span>
        },
        {
            question: <span>Is the migration happening immediately?</span>,
            answer: <span>No. The migration is gradual. Both versions will continue to exist for some time while apps and liquidity providers transition to native USDC. Bridged USDC will remain labeled as “USDC.e” in block explorers, app interfaces, and documentation.</span>
        },
        {
            question: <span>Can I bridge USDC.e from Starknet to other chains?</span>,
            answer: <span>Yes, with Layerswap you can send USDC.e from <Link href={'https://www.starknet.io/'} target='_blank' className='text-primary underline decoration-primary hover:no-underline' >Starknet</Link> and get other forms of USDC including native USDC on other chains.</span>
        },
        {
            question: <span>Can I swap USDC.e for other assets?</span>,
            answer: <span>Yes, you can swap USDC.e for other assets. Easily swap USDC.e on Starknet to other tokens (e.g: USDT, DAI, USDC, ETH) on other chains. For example, bridge USDC.e from Starknet to DAI on Arbitrum One.</span>
        }
    ]

    const benefits = {
        header: 'Why is Layerswap the most optimal way for swapping your bridged USDC',
        perks: [
            {
                name: 'Minimal Fees and Fast Transfers',
                icon: <Zap className='h-9 w-9' />,
                description:
                    "Layerswap is the most affordable and efficient way to bridge or swap your assets within seconds.",
            },
            {
                name: 'Simple Experience',
                icon: <LayoutTemplate className='h-9 w-9' />,
                description:
                    "Swap your USDC.e to USDC on Starknet with just a few clicks. Layerswap is committed to providing the most intuitive UX for asset swapping and bridging.",
            },
            {
                name: 'Multiple swap options',
                icon: <SquareStack className='h-9 w-9' />,
                description:
                    "Swap your USDC.e on Starknet to USDC or other tokens on any supported network."
            },
            {
                name: 'Dedicated Assistance',
                icon: <MessageSquare className='h-9 w-9' />,
                description:
                    <span>Need guidance? Our team is <Link href={'https://layerswap.io/help'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>here</Link> to assist you with any questions or issues throughout the migration process.</span>,
            },
        ]
    }

    const howItWorks = {
        header: '3 Simple Steps to Swap Bridged USDC to Native USDC on Straknet',
        firstStep: 'Fill in the transfer details: USDC.e amount, destination token and address',
        secondStep: 'Connect your Starknet-compatible wallet (Ready, Braavos, Keplr) to Layerswap',
        thirdStep: 'Click “Send from wallet” to initiate the transfer'
    }

    return (
        <Widget>

            <Widget.Header>
                <TransferHeader title={<span>Swap USDC.e to USDC on <span className='underline decoration-primary'>Starknet</span></span>} />
            </Widget.Header>

            <Widget.Content>

                <Benefits benefits={benefits} />

                <HowItWorks howItWorks={howItWorks} />

                <TransferFAQ values={FAQ} />

            </Widget.Content>

        </Widget>
    )
}


export default StarknetTransfer