import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout';
import { FixedSidebar } from '@/components/pageComponents/TransferPage/Sidebar/FixedSidebar';
import TransferHeader from '@/components/pageComponents/TransferPage/TransferHeader';
import SolanaTransfer from '@/components/pageComponents/TransferPage/transfers/solana';
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper';

const config = {
    name: 'solana',
    initialValues: {
        to: "SOLANA_MAINNET",
    },
    metaData: {
        title: 'How to Bridge To Solana via Layerswap - Complete Guide',
        description: 'Discover the simplest way to bridge assets to Solana from other blockchains. Use Layerswap for faster, affordable, and reliable crypto transactions.'
    }
};

export default function TransferSolana() {
    return (
        <TransferLayout
            canonicalUrl={`https://layerswap.io/transfer/${config.name}`}
            metadata={config.metaData}
        >
            <FixedSidebar>
                <FixedSidebar.Header>
                    <TransferHeader title={<span>How to Bridge To <span className='underline decoration-primary'>Solana</span></span>}/>
                </FixedSidebar.Header>
                <FixedSidebar.Content>
                    <WidgetWrapper initialValues={config.initialValues} />
                </FixedSidebar.Content>
            </FixedSidebar>

            <div className="relative flex-auto">
                <main className="space-y-20 py-10 sm:space-y-32 sm:py-32 bg-secondary-800/10">
                    <SolanaTransfer />
                </main>
            </div>
        </TransferLayout>
    );
}