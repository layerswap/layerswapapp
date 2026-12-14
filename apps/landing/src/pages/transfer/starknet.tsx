import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout';
import { FixedSidebar } from '@/components/pageComponents/TransferPage/Sidebar/FixedSidebar';
import TransferHeader from '@/components/pageComponents/TransferPage/TransferHeader';
import StarknetTransfer from '@/components/pageComponents/TransferPage/transfers/starknet';
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper';

const config = {
    name: 'starknet',
    initialValues: {
        to: "STARKNET_MAINNET",
    },
    metaData: {
        title: 'Starknet Bridge | How to Bridge to Starknet | Layerswap',
        description: 'Learn how to bridge to and from Starknet with Layerswap. Follow the transfer guide, choose your tokens, and review your quote in the embedded bridge.'
    }
};

export default function TransferStarknet() {
    return (
        <TransferLayout
            canonicalUrl={`https://layerswap.io/transfer/${config.name}`}
            metadata={config.metaData}
        >
            <FixedSidebar>
                <FixedSidebar.Header>
                    <TransferHeader title={<span>How to Bridge To <span className='underline decoration-primary'>Starknet</span></span>}/>
                </FixedSidebar.Header>
                <FixedSidebar.Content>
                    <WidgetWrapper initialValues={config.initialValues} />
                </FixedSidebar.Content>
            </FixedSidebar>

            <div className="relative flex-auto">
                <main className="space-y-20 py-10 sm:space-y-32 sm:py-32 bg-secondary-800/10">
                    <StarknetTransfer />
                </main>
            </div>
        </TransferLayout>
    );
}