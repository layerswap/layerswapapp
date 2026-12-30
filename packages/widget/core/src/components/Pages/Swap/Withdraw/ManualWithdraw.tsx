import { useRef, useState } from 'react';
import { useCopyClipboard } from '@layerswap/utils/react';
import { useSwapDataState, useSwapDataUpdate } from '@/context/swap';
import { resolveDepositAddress } from '@/helpers/depositActions';
import { useDepositAddressLifecycle } from '@/hooks/useDepositAddressLifecycle';
import { getDepositAddressError } from '@/lib/depositAddressError';
import type { SwapBasicData } from '@/lib/apiClients/layerSwapApiClient';
import DepositAddressInfo from '../Form/DepositAddressForm/DepositAddressInfo';
import { DepositAddressRecoveryView } from '../Form/DepositAddressForm/DepositAddressRecoveryView';
import { ManualDepositButtonView } from './Presentation/ManualDepositButtonView';
import { ManualDepositView } from './Presentation/ManualDepositView';
import { TransferBlock } from './TransferBlock';

export function useManualWithdrawController(swapBasicData: SwapBasicData, active = true) {
    const { mutateDepositActions } = useSwapDataUpdate();
    const { swapDetails, depositActionsResponse, depositActionsError, refuel } = useSwapDataState();
    const [copied, copy] = useCopyClipboard();
    const retryingAddress = useRef(false);
    const [isRetryingAddress, setIsRetryingAddress] = useState(false);

    const depositAddress = resolveDepositAddress(swapBasicData.source_network, depositActionsResponse);
    const reportAddressCopied = useDepositAddressLifecycle('ManualWithdraw', !!(active && swapDetails?.id && depositAddress));

    const addressError = getDepositAddressError(depositAddress, depositActionsResponse, depositActionsError);
    const recoveryError = swapDetails?.id ? addressError : undefined;

    const handleCopy = () => {
        if (!depositAddress) return;
        copy(depositAddress);
        reportAddressCopied();
    };

    const retryAddress = async () => {
        // The ref guards repeated invocations before the retrying state commits.
        if (retryingAddress.current) return;
        retryingAddress.current = true;
        setIsRetryingAddress(true);
        try {
            // Bound mutate revalidates this swap; fetch errors stay in SWR state.
            await mutateDepositActions();
        } finally {
            retryingAddress.current = false;
            setIsRetryingAddress(false);
        }
    };

    return {
        controls: (
            <ManualDepositView swap={swapBasicData}>
                {!recoveryError && (
                    <DepositAddressInfo
                        sourceNetwork={swapBasicData.source_network}
                        sourceToken={swapBasicData.source_token}
                        destinationNetwork={swapBasicData.destination_network}
                        destinationToken={swapBasicData.destination_token}
                        destinationAddress={swapBasicData.destination_address}
                        refuel={!!refuel}
                        depositAddress={depositAddress}
                        isCreatingSwap={!swapDetails?.id}
                        onCopied={reportAddressCopied}
                    />
                )}
            </ManualDepositView>
        ),
        footer: recoveryError ? (
            <TransferBlock reasonCode="deposit_actions_unavailable" path="ManualWithdraw"
                stage="input_transfer" reason={recoveryError}>
                <DepositAddressRecoveryView message={recoveryError}
                    isRetrying={isRetryingAddress} onRetry={retryAddress} />
            </TransferBlock>
        ) : (
            <ManualDepositButtonView loading={!depositAddress} copied={copied} onCopy={handleCopy} />
        ),
    };
}
