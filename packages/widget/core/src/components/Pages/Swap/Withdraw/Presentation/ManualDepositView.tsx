import type { ReactNode } from 'react';
import type { SwapBasicData } from '@/lib/apiClients/layerSwapApiClient';
import PickerTriggerContent from '@/components/Pages/Deposit/_shared/PickerTriggerContent';
import { youSendLabel } from '../../Form/DepositAddressForm/PayFromTriggerView';

/** The deposit widget's address step for a swap that already exists, so its source is fixed. */
export function ManualDepositView({ swap, children }: {
    swap: Pick<SwapBasicData, 'source_network' | 'source_token' | 'source_exchange'>;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col w-full gap-3">
            <div className="bg-secondary-500 rounded-2xl px-4 py-3">
                <PickerTriggerContent
                    label={youSendLabel(swap.source_exchange)}
                    token={swap.source_token}
                    network={swap.source_network}
                    showChevron={false}
                />
            </div>
            {children}
        </div>
    );
}
