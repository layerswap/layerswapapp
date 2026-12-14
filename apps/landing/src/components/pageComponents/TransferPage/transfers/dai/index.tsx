import { Widget } from '../../Widget';
import Link from 'next/link';
import TransferFAQ from '../../FAQComponent';
import { LayoutTemplate, MessageSquare, Zap } from 'lucide-react';
import Benefits from '../../Benefits';
import TransferHeader from '../../TransferHeader';
import HowItWorks from '../../HowItWorks';

const DaiTransfer = () => {

    const FAQ = [
        {
            question: <span>Why is it necessary to migrate your DAI on Starknet? </span>,
            answer: <span>Starknet will be undergoing a planned network upgrade (Regenesis) and  native DAI on Starknet is non-upgradable. DAI holders on Starknet should swap their DAIs for a new version if they want to continue holding the token on Starknet. Read more on Maker’s <Link href={'https://x.com/MakerDAO/status/1746977683190251591?s=20'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>Twitter post</Link> and <Link href={'https://forum.makerdao.com/t/starknet-dai-handover/22033'} target='_blank' className='text-primary underline decoration-primary hover:no-underline'>official forum</Link>.</span>
        },
        {
            question: <span>Is there another option other than migrating the token?</span>,
            answer: <span>Yes, if you prefer not to migrate your DAI, you have the option to transfer it back to Ethereum Layer 1. To move your DAI v0 out of Starknet, you can use the StarkGate bridge available at <Link href={'https://starkgate.starknet.io'} target='_blank' className='text-primary underline decoration-primary hover:no-underline' >https://starkgate.starknet.io</Link>.</span>
        },
        {
            question: <span>Does this concern DAI on other networks?</span>,
            answer: <span>According to the Maker's recent announcement, the native DAI on Ethereum and other Layer 2 networks will not be impacted. Only the native DAI on Starknet, associated with the contract address - <Link href={'https://starkscan.co/contract/0x00da114221cb83fa859dbdb4c44beeaa0bb37c7537ad5ae66fe5e0efd20e6eb3'} target='_blank' className='text-primary underline decoration-primary hover:no-underline' >0x00da114221cb83fa859dbdb4c44beeaa0bb37c7537ad5ae66fe5e0efd20e6eb3</Link>, will be deprecated following the Regenesis upgrade.</span>
        },
        {
            question: <span>Can I do the transfer without connecting my wallet to Layerswap?</span>,
            answer: <span>No, it's not possible to complete the transaction manually in this case. Please be assured that your funds remain secure throughout this process.</span>
        },
        {
            question: <span>What's DAI v0?</span>,
            answer: <span>The DAI you currently hold is referred to as <Link href={'https://starkscan.co/token/0x00da114221cb83fa859dbdb4c44beeaa0bb37c7537ad5ae66fe5e0efd20e6eb3'} target='_blank' className='text-primary underline decoration-primary hover:no-underline' >“DAI v0”</Link>, while the newly deployed version is called <Link href={'https://starkscan.co/token/0x05574eb6b8789a91466f902c380d978e472db68170ff82a5b650b95a58ddf4ad'} target='_blank' className='text-primary underline decoration-primary hover:no-underline' >“DAI”</Link>.</span>
        }
    ]

    const benefits = {
        header: 'Why Layerswap is the most optimal way for migrating your DAI',
        perks: [
            {
                name: 'Minimal Fees, Fast Transfers',
                icon: <Zap className='h-9 w-9' />,
                description:
                    "Layerswap is the most affordable and efficient way to bridge or swap your assets within seconds.",
            },
            {
                name: 'Simple Experience',
                icon: <LayoutTemplate className='h-9 w-9' />,
                description:
                    "Swap your DAI v0 to the new DAI on Starknet with just a few clicks. Layerswap is committed to providing the most intuitive UX for asset swapping and bridging.",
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
        header: '3 Simple Steps to Migrate Old DAI to New Version on Starknet',
        firstStep: 'Fill in the transfer details: your Starknet address and DAI amount',
        secondStep: 'Connect Starknet wallet to Layerswap',
        thirdStep: 'Click “Send from wallet” to initiate the transfer'
    }

    return (
        <>
            <Widget>

                <Widget.Header>
                    <TransferHeader title={<span>Swap Old DAI to New DAI on <span className='underline decoration-primary'>Starknet</span></span>} />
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


export default DaiTransfer
