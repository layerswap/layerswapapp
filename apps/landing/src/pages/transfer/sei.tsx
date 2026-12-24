import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout';
import { FixedSidebar } from '@/components/pageComponents/TransferPage/Sidebar/FixedSidebar';
import TransferHeader from '@/components/pageComponents/TransferPage/TransferHeader';
import SeiTransfer from '@/components/pageComponents/TransferPage/transfers/sei';
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper';

const config = {
    name: 'sei',
    initialValues: {
        from: "SEI_MAINNET",
        to: "SEI_MAINNET",
        fromAsset: "USDC.n",
        toAsset: "USDC",
    },
    metaData: {
        title: 'Swap USDC.n to Native USDC on Sei network via Layerswap',
        description: 'Discover the fastest and most affordable way to migrate your bridged USDC to native USDC on the Sei network with Layerswap.'
    }
};

export default function TransferSei() {

    return (
        <TransferLayout
            canonicalUrl={`https://layerswap.io/transfer/${config.name}`}
            metadata={config.metaData}
        >
            <FixedSidebar>
                <FixedSidebar.Header>
                    <TransferHeader title={<span>Swap USDC.n to Native USDC on <span className="underline decoration-primary">Sei</span></span>}/>
                </FixedSidebar.Header>
                <FixedSidebar.Content>
                    <WidgetWrapper initialValues={config.initialValues} />
                </FixedSidebar.Content>
            </FixedSidebar>

            <div className="relative flex-auto">
                <main className="space-y-20 py-10 sm:space-y-32 sm:py-32 bg-secondary-800/10">
                    <SeiTransfer />
                </main>
            </div>
        </TransferLayout>
    );
}