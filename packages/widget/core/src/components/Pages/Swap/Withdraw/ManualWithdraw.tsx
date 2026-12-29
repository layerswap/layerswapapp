import { TransferBlock } from './TransferBlock';
import { DepositAddressRecoveryView } from '../Form/DepositAddressForm/DepositAddressRecoveryView';
import { getDepositAddressError } from '@/lib/depositAddressError';
import { ManualDepositButtonView } from './Presentation/ManualDepositButtonView';
import { ManualTransferView } from './Presentation/ManualTransferView';
import DepositQuoteDetails from '../Form/DepositAddressForm/DepositQuoteDetails';
import { TransferInstructions } from '../Form/DepositAddressForm/ManualTransferCopy';
import { Partner } from '@/Models/Partner';
import { ExtendedAddress } from '@layerswap/ui-kit/internal';
import { Widget } from '@/components/Widget/Index';
import { useInitialSettings } from '@/context/settings';
import { useSwapDataState, useSwapDataUpdate } from '@/context/swap';
import { resolveDepositAddress } from '@/helpers/depositActions';
import useWallet from '@/hooks/useWallet';
import { Address } from '@/lib/address/Address';
import { useAddressName } from '@/stores/addressBookStore';
import { DepositAction, SwapBasicData } from '@/lib/apiClients/layerSwapApiClient';
import { useCopyClipboard } from '@layerswap/utils/react';
import { SwapLifecycleStep, type Refuel } from '@layerswap/widget-types';
import { FC, useEffect, useMemo, useRef, useState } from 'react';
import { useCallbacks } from '@/context/callbackProvider'
import { lifecycleContextFromSwap } from '@/lib/swapLifecycle'
import { type ObservedLifecycleEvent, useLifecycleObservation } from '@/hooks/useLifecycleObservation'

const AWAITING_USER_DEPOSIT: ObservedLifecycleEvent = {
    step: SwapLifecycleStep.AwaitingUserDeposit,
    stage: 'input_transfer',
    outcome: 'pending',
    path: 'ManualWithdraw',
    action: 'manual_deposit',
}

interface Props {
    swapBasicData: SwapBasicData;
    depositActions: DepositAction[] | undefined;
    refuel?: Refuel | undefined;
    partner?: Partner;
    type: 'widget' | 'contained';
}

export function useManualWithdrawController({
    swapBasicData,
    depositActions,
    refuel,
    partner,
}: Props, active = true) {
    const { wallets } = useWallet();
    const { mutateDepositActions } = useSwapDataUpdate();
    const { swapDetails, depositActionsError } = useSwapDataState();
    const retryingAddress = useRef(false);
    const [isRetryingAddress, setIsRetryingAddress] = useState(false);
    const { onSwapLifecycle } = useCallbacks();
    const [copied, copy] = useCopyClipboard();
    const [copiedAddress, setCopiedAddress] = useState<string>();
    const wasActive = useRef(active);
    useEffect(() => {
        const becameEligible = active && !wasActive.current;
        wasActive.current = active;
        if (becameEligible) setCopiedAddress(undefined);
    }, [active]);
    const initialSettings = useInitialSettings();
    const depositAddress = resolveDepositAddress(
        swapBasicData?.source_network,
        depositActions,
    );
    const { destination_address: destinationAddressFromQuery } =
        initialSettings;

    const destinationWallet = wallets.find(
        (wallet) =>
            wallet.address.toLowerCase() ==
            swapBasicData?.destination_address?.toLowerCase(),
    );
    const savedName = useAddressName(
        swapBasicData.destination_address,
        swapBasicData.destination_network,
    );
    const addressProviderIcon =
        destinationAddressFromQuery &&
        partner?.is_wallet &&
        Address.equals(
            destinationAddressFromQuery,
            swapBasicData?.destination_address!,
            swapBasicData?.destination_network || null,
        ) &&
        partner?.logo;

    const lifecycleContext = useMemo(
        () => lifecycleContextFromSwap(swapBasicData, swapDetails),
        [
            swapBasicData.destination_address,
            swapBasicData.destination_network.name,
            swapBasicData.destination_token.symbol,
            swapBasicData.requested_amount,
            swapBasicData.source_network.name,
            swapBasicData.source_token.symbol,
            swapBasicData.use_deposit_address,
            swapDetails?.id,
            swapDetails?.source_address,
        ],
    )

    // A source address arriving later enriches the report but never repeats it.
    useLifecycleObservation(active && swapDetails?.id && depositAddress ? AWAITING_USER_DEPOSIT : undefined, lifecycleContext)

    const handleCopy = () => {
        if (depositAddress) {
            setCopiedAddress(depositAddress);
            copy(depositAddress);
            onSwapLifecycle({
                step: SwapLifecycleStep.DepositAddressCopied,
                stage: 'input_transfer',
                outcome: 'pending',
                path: 'ManualWithdraw',
                action: 'copy_deposit_address',
                ...lifecycleContext,
            })
        }
    };

    const addressError = getDepositAddressError(depositAddress, depositActions, depositActionsError);
    const recoveryError = swapDetails?.id ? addressError : undefined;
    const retryAddress = async () => {
        // The ref guards repeated invocations before the retrying state commits.
        if (retryingAddress.current) {
            return;
        }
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
    const isCopied = copied && copiedAddress === depositAddress;
    const footer = recoveryError ? (
        <TransferBlock reasonCode="deposit_actions_unavailable" path="ManualWithdraw"
            stage="input_transfer" reason={recoveryError}>
            <DepositAddressRecoveryView message={recoveryError}
                isRetrying={isRetryingAddress} onRetry={retryAddress} />
        </TransferBlock>
    ) : (
        <ManualDepositButtonView loading={!depositAddress} copied={isCopied} onCopy={handleCopy} />
    );

    const { source_network, source_token, destination_network, destination_token, destination_address } = swapBasicData;
    const route = {
        sourceNetwork: source_network,
        sourceToken: source_token,
        destinationNetwork: destination_network,
        destinationToken: destination_token,
        destinationAddress: destination_address,
        refuel: !!refuel,
    };

    return { controls: (
            <ManualTransferView
                swapBasicData={swapBasicData}
                depositAddress={depositAddress}
                addressUnavailable={!depositAddress && !!recoveryError}
                copied={isCopied}
                onCopy={handleCopy}
                recipient={{
                    wallet: destinationWallet,
                    partnerIcon: addressProviderIcon || undefined,
                    savedName,
                }}
                recipientAddress={
                    Address.isValid(destination_address, destination_network) ? (
                        <ExtendedAddress
                            address={destination_address}
                            network={destination_network}
                            shouldShowChevron={false}
                        />
                    ) : undefined
                }
                instructions={<TransferInstructions {...route} />}
                quoteDetails={<DepositQuoteDetails {...route} isCreatingSwap={!depositAddress} />}
            />
        ), footer };
}
const ManualWithdraw: FC<Props> = props => {
    const model = useManualWithdrawController(props);
    return <>{model.controls}<Widget.Footer sticky={props.type === 'widget'}>{model.footer}</Widget.Footer></>;
};
export default ManualWithdraw;
