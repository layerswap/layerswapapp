import type { Exchange } from '@/Models/Exchange';
import type { NetworkRoute, Token } from '@layerswap/widget-types';
import { SelectedRouteDisplay } from '@/components/Input/RoutePicker/Routes';
import PickerTriggerContent from '@/components/Pages/Deposit/_shared/PickerTriggerContent';

export function PayFromTriggerContent({
    exchange,
    selectedSource,
    hasMultipleOptions,
    hideDestinationPicker,
}: {
    exchange?: Exchange;
    selectedSource: { network: NetworkRoute; token: Token } | null;
    hasMultipleOptions: boolean;
    hideDestinationPicker?: boolean;
}) {
    return (
        <>
            {hideDestinationPicker ? (
                <PickerTriggerContent
                    label={youSendLabel(exchange)}
                    token={selectedSource?.token}
                    network={selectedSource?.network}
                    placeholder="Select source"
                    showChevron={hasMultipleOptions}
                />
            ) : (
                <SelectedRouteDisplay
                    route={selectedSource?.network}
                    token={selectedSource?.token}
                    placeholder="Select source"
                />
            )}
        </>
    );
}

export const youSendLabel = (exchange?: Exchange) => exchange ? `You send from ${exchange.display_name}` : 'You send';

export const payFromTriggerClassName = (hideDestinationPicker?: boolean) =>
    `bg-secondary-500 hover:bg-secondary-400/70 rounded-xl px-4 py-3 transition-colors ${hideDestinationPicker ? 'pr-4 rounded-2xl!' : ''}`;
