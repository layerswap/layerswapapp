import { Widget } from '../../Widget';
import TransferFAQ from '../../FAQComponent';
import Link from 'next/link';
import Benefits from '../../Benefits';
import { MessageSquare, Wallet, Waypoints } from 'lucide-react';
import TransferHeader from '../../TransferHeader';
import HowItWorks from '../../HowItWorks';
import { bridgeNetworks } from '@/content/bridgeNetworks';

const network = bridgeNetworks.find(({ slug }) => slug === 'starknet')!;

const StarknetTransfer = () => {
    const benefits = {
        header: 'Bridge to Starknet with Layerswap',
        perks: [
            {
                name: 'Supported networks and tokens',
                icon: <Waypoints className='h-9 w-9' />,
                description: network.introduction,
            },
            {
                name: 'Your Starknet wallet',
                icon: <Wallet className='h-9 w-9' />,
                description: network.walletNote,
            },
            {
                name: 'Dedicated assistance',
                icon: <MessageSquare className='h-9 w-9' />,
                description: <span>Need help with your transfer? Visit the <Link href='/help' className='text-primary underline decoration-primary hover:no-underline'>Layerswap Help Center</Link>.</span>,
            },
        ],
    };

    const howItWorks = {
        header: '3 Simple Steps to Bridge to Starknet',
        firstStep: 'Select your source network, tokens, and amount, with Starknet as the destination',
        secondStep: 'Enter your Starknet receiving address and review the fees and amount received',
        thirdStep: 'Follow the deposit instructions in the widget and track your transfer as it completes',
    };

    return (
        <Widget>
            <Widget.Header>
                <TransferHeader title={<span>How to Bridge To <span className='underline decoration-primary'>Starknet</span></span>} />
            </Widget.Header>
            <Widget.Content>
                <Benefits benefits={benefits} />
                <HowItWorks howItWorks={howItWorks} />
                {network.sections.map((section) => (
                    <div key={section.title} className='space-y-5'>
                        <h2 className='font-semibold text-xl sm:text-2xl text-primary-text'>{section.title}</h2>
                        <div className='rounded-lg bg-secondary-500 p-5 space-y-3 border border-secondary-500 text-secondary-text'>
                            {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                        </div>
                    </div>
                ))}
                <TransferFAQ values={network.faqs} />
                <div className='space-y-5'>
                    <h2 className='font-semibold text-xl sm:text-2xl text-primary-text'>More about Starknet</h2>
                    <ul className='space-y-3'>
                        {network.resources.map(({ label, href }) => (
                            <li key={href}><Link href={href} className='text-primary underline decoration-primary hover:no-underline'>{label}</Link></li>
                        ))}
                    </ul>
                </div>
            </Widget.Content>
        </Widget>
    );
};

export default StarknetTransfer;
