import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout';
import { FixedSidebar } from '@/components/pageComponents/TransferPage/Sidebar/FixedSidebar';
import TransferHeader from '@/components/pageComponents/TransferPage/TransferHeader';
import DaiTransfer from '@/components/pageComponents/TransferPage/transfers/dai';
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper';

const config = {
    name: 'dai',
    initialValues: {
        from: "STARKNET_MAINNET",
        to: "STARKNET_MAINNET",
        fromAsset: "DAIv0",
        toAsset: "DAI",
    },
    metaData: {
        title: 'Swap Old DAI to New DAI on Starknet I Layerswap Guide',
        description: 'Discover the fastest and most cost-efficient way to migrate your DAI v0 to the new DAI version on Starknet with Layerswap.'
    }
};

export default function TransferDai() {
    return (
        <TransferLayout
            canonicalUrl={`https://layerswap.io/transfer/${config.name}`}
            metadata={config.metaData}
        >
            <FixedSidebar>
                <FixedSidebar.Header>
                    <TransferHeader title={<span>Swap Old DAI to New DAI on <span className='underline decoration-primary'>Starknet</span></span>}/>
                </FixedSidebar.Header>
                <FixedSidebar.Content>
                    <WidgetWrapper initialValues={config.initialValues} />
                </FixedSidebar.Content>
            </FixedSidebar>

            <div className="relative flex-auto">
                <main className="space-y-20 py-10 sm:space-y-32 sm:py-32 bg-secondary-800/10">
                    <DaiTransfer />
                </main>
            </div>
        </TransferLayout>
    );
}