import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout';
import { FixedSidebar } from '@/components/pageComponents/TransferPage/Sidebar/FixedSidebar';
import TransferHeader from '@/components/pageComponents/TransferPage/TransferHeader';
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper';
import StarknetTransfer from '@/components/pageComponents/TransferPage/transfers/starknet_usdc';

const config = {
    name: 'starknet_usdc',
    initialValues: {
        from: "STARKNET_MAINNET",
        to: "STARKNET_MAINNET",
        fromAsset: "USDC.e",
        toAsset: "USDC"
    },
    metaData: {
        title: 'Swap USDC.e to USDC on Starknet I Layerswap Guide',
        description: 'Learn how to swap bridged USDC to native USDC on Starknet using Layerswap – fast transfers, low fees, and a seamless migration process.'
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
                    <TransferHeader title={<span>Swap USDC.e to USDC on <span className='underline decoration-primary'>Starknet</span></span>}/>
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