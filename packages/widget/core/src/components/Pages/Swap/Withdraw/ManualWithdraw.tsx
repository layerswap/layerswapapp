import { TransferBlock } from './TransferBlock';
import { DepositAddressRecoveryView } from '../Form/DepositAddressForm/DepositAddressRecoveryView';
import { getDepositAddressError } from '@/lib/depositAddressError';
import { ManualSourceSelectorView } from './Presentation/ManualSourceSelectorView';
import { DepositQRCodeView } from './Presentation/DepositQRCodeView';
import { ManualDepositButtonView } from './Presentation/ManualDepositButtonView';
import { Partner } from '@/Models/Partner';
import { ExtendedAddress } from '@layerswap/ui-kit/internal';
import { Widget } from '@/components/Widget/Index';
import { useAsyncModal } from '@/context/asyncModal';
import { useInitialSettings } from '@/context/settings';
import { useSwapDataState, useSwapDataUpdate } from '@/context/swap';
import { depositActionUnits, getDepositAddressAction, matchesDepositAsset } from '@/helpers/depositActions';
import useExchangeNetworks from '@/hooks/useExchangeNetworks';
import useWallet from '@/hooks/useWallet';
import { Address } from '@/lib/address/Address';
import { useAddressName } from '@/stores/addressBookStore';
import {
    DepositAction,
    SwapBasicData,
    SwapQuote,
} from '@/lib/apiClients/layerSwapApiClient';
import { formatUnits } from '@layerswap/utils';
import { useCopyClipboard } from '@layerswap/utils/react';
import { CopyButton } from '@layerswap/ui-kit/internal';
import {
    Network,
    NetworkRoute,
    Token,
    SwapLifecycleStep,
    type Refuel,
} from '@layerswap/widget-types';
import { FC, useEffect, useMemo, useRef, useState } from 'react';
import QuoteDetails from '../Form/FeeDetails';
import { SwapFormValues } from '../Form/SwapFormValues';
import { ManualInstructionsView } from './Presentation/ManualInstructionsView';
import { handleLimitsUpdate } from './QuoteUpdate';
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
    quote?: SwapQuote;
    isQuoteLoading?: boolean;
}

export function useManualWithdrawController({
    swapBasicData,
    depositActions,
    refuel,
    partner,
    type,
    quote,
    isQuoteLoading,
}: Props, active = true) {
    const { wallets } = useWallet();
    const { createSwap, setSwapId, mutateDepositActions } = useSwapDataUpdate();
    const { swapId, swapDetails, depositActionsError } = useSwapDataState();
    const retryingAddress = useRef(false);
    const [isRetryingAddress, setIsRetryingAddress] = useState(false);
    const { onSwapLifecycle } = useCallbacks();
    const [isPopoverOpen, setIsPopoverOpen] = useState(false);
    const [selectedFrom, setSelectedFrom] = useState<{
        network: Network | null;
        token: Token | null;
    }>({
        network: swapBasicData?.source_network ?? null,
        token: swapBasicData?.source_token ?? null,
    });

    const [loading, setLoading] = useState(false);
    const { getConfirmation } = useAsyncModal();

    const [showQR, setShowQR] = useState(false);
    const [copied, copy] = useCopyClipboard();
    const [copiedAddress, setCopiedAddress] = useState<string>();
    const wasActive = useRef(active);
    useEffect(() => {
        const becameEligible = active && !wasActive.current;
        wasActive.current = active;
        if (!becameEligible || loading) return;
        setShowQR(false);
        setIsPopoverOpen(false);
        setCopiedAddress(undefined);
        setSelectedFrom({ network: swapBasicData.source_network, token: swapBasicData.source_token });
    }, [active]);
    const initialSettings = useInitialSettings();
    // Actions are keyed by swap ID, but the form can still describe the previous
    // network until independent polling returns the replacement swap.
    const hasCurrentSwap = !!swapId && swapDetails?.id === swapId;
    const { source_network, source_token } = swapBasicData;
    const candidate = hasCurrentSwap ? getDepositAddressAction(source_network, depositActions) : undefined;
    const action = candidate && matchesDepositAsset(candidate, source_network, source_token) ? candidate : undefined;
    const units = action && depositActionUnits(action);
    // Exchanges require a fixed amount. A standalone deposit address can accept any amount.
    const missingExchangeAmount = !!swapBasicData.source_exchange && !!action?.to_address && !units;
    const depositAddress = missingExchangeAmount ? undefined : action?.to_address;
    const depositAmount = units ? formatUnits(units, source_token.decimals) : undefined;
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

    const swapValues = useMemo<SwapFormValues>(() => ({
        amount: depositAmount,
        from: (selectedFrom.network ?? source_network) as NetworkRoute,
        to: swapBasicData.destination_network as NetworkRoute,
        fromAsset: selectedFrom.token ?? source_token,
        toAsset: swapBasicData.destination_token,
        refuel: !!refuel,
        destination_address: swapBasicData.destination_address,
        fromExchange: swapBasicData.source_exchange,
        depositMethod: 'deposit_address',
    }), [swapBasicData, refuel, depositAmount, selectedFrom, source_network, source_token]);

    const handleClick = async (network: Network, token: Token) => {
        if (depositAmount === undefined) return;

        const nextSwapValues: SwapFormValues = {
            ...swapValues,
            from: network as NetworkRoute,
            fromAsset: token,
        };

        try {
            setLoading(true);

            await handleLimitsUpdate({
                swapValues: nextSwapValues,
                useGasless: false,
                network,
                token,
                getConfirmation,
            });

            const swapData = await createSwap(nextSwapValues, initialSettings);
            const swapId = swapData?.swap?.id;
            if (!swapId) throw new Error('Swap ID is undefined');

            setSwapId(swapId);
            setSelectedFrom({ network, token });
            setIsPopoverOpen(false);
        } catch (e) {
            console.error('Swap creation error:', e);
        } finally {
            setLoading(false);
        }
    };

    const exchangeNetworkParams = useMemo(
        () => ({
            fromExchange: swapBasicData?.source_exchange?.name,
            to: swapBasicData?.destination_network?.name,
            toAsset: swapBasicData?.destination_token?.symbol,
        }),
        [swapBasicData],
    );

    const {
        networks: withdrawalNetworks,
        isLoading: exchangeSourceNetworksLoading,
    } = useExchangeNetworks(active ? exchangeNetworkParams : {});

    const instructionError = missingExchangeAmount
        ? 'The deposit amount is unavailable. Please try again.'
        : getDepositAddressError(depositAddress, depositActions, depositActionsError);
    const recoveryError = hasCurrentSwap ? instructionError : undefined;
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
    const footer = recoveryError ? (
        <TransferBlock reasonCode="deposit_actions_unavailable" path="ManualWithdraw"
            stage="input_transfer" reason={recoveryError}>
            <DepositAddressRecoveryView message={recoveryError} title={missingExchangeAmount ? "Couldn't load deposit instructions" : undefined}
                isRetrying={isRetryingAddress || loading} onRetry={retryAddress} />
        </TransferBlock>
    ) : (
        <ManualDepositButtonView loading={!depositAddress || loading}
            copied={copied && copiedAddress === depositAddress} onCopy={handleCopy} />
    );

    return { controls: (
            <ManualInstructionsView
                swapBasicData={swapBasicData}
                quote={quote}
                loading={loading || exchangeSourceNetworksLoading}
                depositAddress={depositAddress}
                depositAmount={depositAmount}
                sourceSelector={
                    <ManualSourceSelectorView
                        network={selectedFrom.network ?? source_network}
                        withdrawalNetworks={withdrawalNetworks}
                        isPopoverOpen={isPopoverOpen}
                        setIsPopoverOpen={setIsPopoverOpen}
                        onSelect={handleClick}
                    />
                }
                amountCopy={depositAmount !== undefined &&
                    <CopyButton
                        toCopy={depositAmount}
                        iconClassName="text-secondary-text"
                    />
                }
                addressCopy={
                    <CopyButton
                        toCopy={depositAddress || ''}
                        className="flex"
                    />
                }
                depositAddressError={recoveryError}
                qr={depositAddress ? (
                    <DepositQRCodeView
                        depositAddress={depositAddress}
                        showQR={showQR}
                        setShowQR={setShowQR}
                    />
                ) : undefined}
                destinationAddress={
                    swapBasicData?.destination_network &&
                    Address.isValid(
                        swapBasicData?.destination_address,
                        swapBasicData?.destination_network,
                    ) ? (
                        <ExtendedAddress
                            address={swapBasicData?.destination_address}
                            network={swapBasicData?.destination_network}
                            shouldShowChevron={false}
                        />
                    ) : undefined
                }
                recipient={{
                    wallet: destinationWallet,
                    partnerIcon: addressProviderIcon || undefined,
                    savedName,
                }}
                quoteDetails={
                    <QuoteDetails
                        swapValues={swapValues}
                        quote={quote}
                        isQuoteLoading={isQuoteLoading}
                    />
                }
            />
        ), footer };
}
const ManualWithdraw: FC<Props> = props => {
    const model = useManualWithdrawController(props);
    return <>{model.controls}<Widget.Footer sticky={props.type === 'widget'}>{model.footer}</Widget.Footer></>;
};
export default ManualWithdraw;
