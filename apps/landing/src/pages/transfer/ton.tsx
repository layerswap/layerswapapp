import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout';
import { FixedSidebar } from '@/components/pageComponents/TransferPage/Sidebar/FixedSidebar';
import TransferHeader from '@/components/pageComponents/TransferPage/TransferHeader';
import TONTransfer from '@/components/pageComponents/TransferPage/transfers/ton';
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper';

const config = {
    name: 'ton',
    initialValues: {
        to: 'TON_MAINNET',
    },
    metaData: {
        title: 'How to Bridge USDT to TON Blockchain I Layerswap Guide',
        description:
            'Get connected to the TON ecosystem via Layerswap. Easily transfer your funds to the TON blockchain from any network & explore the growing ecosystem.',
    },
};

export default function TransferTon() {

    return (
        <TransferLayout
            canonicalUrl={`https://layerswap.io/transfer/${config.name}`}
            metadata={config.metaData}
        >
            <FixedSidebar>
                <FixedSidebar.Header>
                    <TransferHeader title={<span>Transfer USDT to <span className='underline decoration-primary'>TON</span> Blockchain</span>}/>
                </FixedSidebar.Header>
                <FixedSidebar.Content>
                    <WidgetWrapper initialValues={config.initialValues} />
                </FixedSidebar.Content>
            </FixedSidebar>

            <div className="relative flex-auto">
                <main className="space-y-20 py-10 sm:space-y-32 sm:py-32 bg-secondary-800/10">
                    <TONTransfer />
                </main>
            </div>
        </TransferLayout>
    );
}
