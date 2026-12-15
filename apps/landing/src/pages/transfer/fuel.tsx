import TransferLayout from '@/components/pageComponents/TransferPage/TransferLayout';
import { FixedSidebar } from '@/components/pageComponents/TransferPage/Sidebar/FixedSidebar';
import TransferHeader from '@/components/pageComponents/TransferPage/TransferHeader';
import FuelTransfer from '@/components/pageComponents/TransferPage/transfers/fuel';
import { WidgetWrapper } from '@/components/pageComponents/TransferPage/WidgetWrapper';

const config = {
    name: 'fuel',
    initialValues: {
        to: "FUEL_MAINNET",
    },
    metaData: {
        title: 'Fuel Bridge | How to Bridge to Fuel | Layerswap',
        description: 'Learn how to bridge to and from Fuel with Layerswap. Follow the transfer guide, choose your tokens, and review your quote in the embedded bridge.'
    }
};

export default function TransferFuel() {
    return (
        <TransferLayout
            canonicalUrl={`https://layerswap.io/transfer/${config.name}`}
            metadata={config.metaData}
        >
            <FixedSidebar>
                <FixedSidebar.Header>
                    <TransferHeader title={<span>How to Bridge To <span className='underline decoration-primary'>Fuel</span></span>}/>
                </FixedSidebar.Header>
                <FixedSidebar.Content>
                    <WidgetWrapper initialValues={config.initialValues} />
                </FixedSidebar.Content>
            </FixedSidebar>

            <div className="relative flex-auto">
                <main className="space-y-20 py-10 sm:space-y-32 sm:py-32 bg-secondary-800/10">
                    <FuelTransfer />
                </main>
            </div>
        </TransferLayout>
    );
}