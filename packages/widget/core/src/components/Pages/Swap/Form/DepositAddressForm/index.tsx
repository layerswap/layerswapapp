import { getDepositAddressError } from '@/lib/depositAddressError';
import { DepositAddressErrorView } from './DepositAddressRecoveryView';
import { TransferBlock } from '../../Withdraw/TransferBlock';
import { SwapStatus } from '@layerswap/widget-types';
import { FC, ReactNode, Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Form, useFormikContext } from "formik";
import { Widget } from "@/components/Widget/Index";
import { Partner } from "@/Models/Partner";
import { useValidationContext } from "@/context/validationContext";
import useWallet from "@/hooks/useWallet";
import { Address as AddressClass } from "@/lib/address/Address";
import useAutoSourceRoute from "@/hooks/useAutoSourceRoute";
import { useSwapDataState, useSwapDataUpdate } from "@/context/swap";
import { useInitialSettings } from "@/context/settings";
import { TransactionType } from "@/lib/apiClients/layerSwapApiClient";
import FundingSourcePicker from "./FundingSourcePicker";
import InlineCalculator from "./InlineCalculator";
import { TransferInstructions, TransferNotes } from "./ManualTransferCopy";
import RecipientPicker from "./RecipientPicker";
import PayFromPicker from "./PayFromPicker";
import ReceivePicker from "./ReceivePicker";
import DepositAddressInfo from "./DepositAddressInfo";
import DepositAddressFormButton from "./DepositAddressFormButton";
import { DepositAddressTransition } from "./DepositAddressTransition";
import { resolveDepositAddress } from "@/helpers/depositActions";
import { SwapFormValues } from "../SwapFormValues";
import EnterAddressButton from "../SecondaryComponents/EnterAddressButton";
import SubmitButton from "@/components/Buttons/submitButton";
// `Processing` is the post-deposit progress UI. It only renders when the
// user has already submitted a swap and is mid-flow — on first paint of
// `/` it is always inactive. Lazy-loading keeps the Withdraw component
// graph (transferProcessing, multi-step wallet UI, etc.) out of the home
// page's entry chunks.
const Processing = lazy(() => import(/* webpackChunkName: "swap-processing" */ "../../Withdraw/Processing"))
const SwapSummary = lazy(() => import("../../Withdraw/Summary"));
import ValidationError from "../SecondaryComponents/validationError";
import { NetworkRoute, Token } from "@layerswap/widget-types";

type Props = {
    partner?: Partner;
    /** The Swap page's manual layout: exchange filter, recipient picker, inline
     * calculator and the way back to a wallet. The deposit widget leaves it off. */
    isSwapPage?: boolean;
    /** When true, do not render the destination picker. Caller is responsible
     * for setting `to` / `toAsset` Formik values before mount (e.g. via
     * `lockTo`/`lockToAsset` initial settings or its own picker UI). */
    hideDestinationPicker?: boolean;
    /** The caller owns Formik's `destination_address`, so the address card
     * renders as a skeleton while its swap is being created. */
    lockDestinationAddress?: boolean;
    /** When true, suppress the "Powered by Layerswap" footer. Used by the
     * deposit widget, which renders a single powered-by footer at its own root
     * so it shows on every step rather than only this reused form. */
    hidePoweredBy?: boolean;
    /** When provided, replaces the built-in destination ReceivePicker with a
     * caller-supplied destination row and lays out the source picker as the
     * labeled "Send" row. The deposit widget passes an integrator-constrained,
     * wallet-less picker here so the no-wallet flow matches the default
     * Send/Receive layout while keeping the destination locked to its config. */
    destinationPicker?: ReactNode;
};

const SWAP_PAGE_LABELS = { copy: 'Copy address', generating: 'Getting address', more: 'Send more' };

const DepositAddressForm: FC<Props> = ({ partner, isSwapPage, hideDestinationPicker, lockDestinationAddress, hidePoweredBy, destinationPicker }) => {
    const {
        values, isSubmitting, setFieldValue, setValues, submitForm
    } = useFormikContext<SwapFormValues>();

    const { to: destination, destination_address, toAsset: toCurrency, from, fromAsset, fromExchange, amountPresetPending, amountPresetError } = values || {};

    const { sourceRoutes, isAutoSourceUpdating, hasNoAllowedSource, replacedSource } = useAutoSourceRoute({ isSwapPage });

    const initialSettings = useInitialSettings();
    const { provider: sourceWalletProvider } = useWallet(from, 'withdrawal');
    const isManualLocked = initialSettings.hideDepositMethod && initialSettings.depositMethod === 'deposit_address';
    // The From row switches back to a wallet, unless the integrator hides it.
    const canUseWallet = isSwapPage && initialSettings.hideFrom && !isManualLocked
        && (!from || (!!sourceWalletProvider && !!from.deposit_methods?.includes('wallet')));

    useEffect(() => {
        setFieldValue('depositMethod', 'deposit_address', true)
        if (isSwapPage) setFieldValue('refuel', false, true)
    }, [])

    const { formValidation } = useValidationContext();
    const { swapId, swapBasicData, swapDetails, depositActionsResponse, refuel, swapError, swapDetailsError, depositActionsError, setSwapError } = useSwapDataState();
    const { setSwapId, mutateSwap, mutateDepositActions } = useSwapDataUpdate();
    const [isRetrying, setIsRetrying] = useState(false);

    const isValid = !formValidation.message;
    const error = formValidation.message;

    const allFieldsReady = !!(from && fromAsset && destination && toCurrency && destination_address);

    const swapMatchesValues = useMemo(() => {
        if (!swapId || !swapBasicData || !allFieldsReady) return false;
        return (
            swapBasicData.use_deposit_address &&
            swapBasicData.source_network?.name === from?.name &&
            swapBasicData.source_token?.symbol === fromAsset?.symbol &&
            swapBasicData.destination_network?.name === destination?.name &&
            swapBasicData.destination_token?.symbol === toCurrency?.symbol &&
            AddressClass.equals(swapBasicData.destination_address ?? '', destination_address ?? '', destination)
        );
    }, [swapId, swapBasicData, from, fromAsset, destination, toCurrency, destination_address, allFieldsReady]);

    // Auto-create the swap once form is complete. The ref tracks the last
    // attempted (exchange, from, fromAsset, to, toAsset, address) tuple so we don't loop:
    // if the just-created swap is then dropped by the stale-swap effect (e.g.
    // because the API echoes the address in a different canonical form), the
    // same key must not be auto-resubmitted. Cleared by explicit user actions
    // like "Deposit more", and whenever the form drops to incomplete (e.g.
    // wallet disconnects) so reconnecting the same wallet re-creates the swap.
    const attemptedKeyRef = useRef<string | null>(null);
    // The key whose attempt finished. Without a swap or an error, the user declined a confirmation.
    const [settledKey, setSettledKey] = useState<string | null>(null);
    const fieldKey = allFieldsReady
        ? `${fromExchange?.name ?? ''}|${from?.name}|${fromAsset?.symbol}|${destination?.name}|${toCurrency?.symbol}|${destination_address?.toLowerCase()}`
        : null;

    // Preserve swaps whose route is unknown. A submitted snapshot can establish
    // a route mismatch before the details request finishes.
    useEffect(() => {
        if (!swapId || !swapBasicData || swapMatchesValues) return;
        if (swapDetails && swapDetails.id !== swapId) return;

        setSwapId(undefined);
        if (fieldKey && attemptedKeyRef.current === fieldKey) {
            setSwapError?.('The deposit does not match your selection. Please try again.');
        }
    }, [swapId, swapBasicData, swapDetails, swapMatchesValues, fieldKey, setSwapId, setSwapError]);

    useEffect(() => {
        if (!fieldKey) {
            attemptedKeyRef.current = null;
            return;
        }
        if (swapId || isSubmitting || !isValid) return;
        if (isAutoSourceUpdating || amountPresetPending || amountPresetError) return;
        if (attemptedKeyRef.current === fieldKey) return;
        attemptedKeyRef.current = fieldKey;
        submitForm().finally(() => setSettledKey(fieldKey));
    }, [fieldKey, swapId, isSubmitting, isValid, submitForm, isAutoSourceUpdating, amountPresetPending, amountPresetError]);

    const depositAddress = resolveDepositAddress(from, depositActionsResponse);

    // Show the Processing panel once the swap has moved past the
    // "user-needs-to-send" phase (i.e. any status other than created /
    // user_transfer_pending). Until then, keep showing the QR + fees.
    const isPostUserTransferStatus = !!swapDetails?.status
        && swapDetails.status !== SwapStatus.UserTransferPending
        && swapDetails.status !== SwapStatus.Created;
    const isProcessing = !!swapId && swapMatchesValues && isPostUserTransferStatus;
    // The Processing panel renders "Transfer complete" as soon as an output
    // transaction exists (resolveSwapPhase's `outputReady`: a hash + amount) —
    // even before the output tx status string flips to "completed". Mirror that
    // exact signal here so the "Deposit more" button appears at the same moment
    // the panel shows the deposit as done, instead of waiting for a status the
    // panel never gates on.
    const outputTx = swapDetails?.transactions?.find(t => t.type === TransactionType.Output);
    const hasOutputTx = !!(outputTx?.transaction_hash && outputTx?.amount);
    const isCompleted = !!swapId && swapMatchesValues && hasOutputTx;
    const showDepositInfo = !!swapId && swapMatchesValues && !isProcessing;
    const addressError = getDepositAddressError(depositAddress, showDepositInfo ? depositActionsResponse : undefined, depositActionsError);
    const depositError = swapError || swapDetailsError || addressError;
    const isDeclined = !!fieldKey && settledKey === fieldKey && !swapId && !isSubmitting && !isRetrying && !depositError && isValid;
    const blockedAddressError = showDepositInfo && !swapError && !swapDetailsError ? addressError : undefined;

    const retryDeposit = async () => {
        if (isSubmitting || isRetrying || !fieldKey || !isValid) return;
        setIsRetrying(true);
        setSwapError?.(null);
        try {
            if (swapId) {
                // A failed read must not create another swap or change its id.
                // SWR retains any new failure so the retry remains available.
                await Promise.allSettled([mutateSwap(), mutateDepositActions()]);
            } else {
                attemptedKeyRef.current = fieldKey;
                await submitForm();
            }
        } finally {
            setIsRetrying(false);
        }
    };

    // Clear the cached attempt key so re-selecting the same route re-creates the swap.
    const resetSwap = (network?: NetworkRoute, token?: Token) => {
        const isSameSource = from?.name === network?.name && fromAsset?.symbol === token?.symbol;
        if (isSameSource) {
            if (!swapId) attemptedKeyRef.current = null;
            return;
        }
        startOver();
    };

    const startOver = () => {
        attemptedKeyRef.current = null;
        setSettledKey(null);
        setSwapError?.(null);
        setSwapId(undefined);
    };

    const switchToWallet = () => {
        setValues({ ...values, depositMethod: 'wallet', fromExchange: undefined }, true);
    };

    const sourceNotice = useMemo(() => {
        if (hasNoAllowedSource && fromExchange && destination && toCurrency)
            return `No route from ${fromExchange.display_name} to ${toCurrency.asset} on ${destination.display_name}. Choose another exchange or destination.`;
        if (!replacedSource || !from || !fromAsset) return undefined;
        const scope = fromExchange ? `for ${fromExchange.display_name} transfers` : 'for manual transfers to this destination';
        return `${replacedSource.token} on ${replacedSource.network} isn't available ${scope}. Switched to ${fromAsset.asset} on ${from.display_name}.`;
    }, [hasNoAllowedSource, replacedSource, fromExchange, from, fromAsset, destination, toCurrency]);

    const content = isProcessing ? (
        <Suspense fallback={null}>
            <Processing />
        </Suspense>
    ) : (
        <Widget.Content>
            <div className="w-full flex flex-col justify-between flex-1 relative min-h-60">
                <div className="flex flex-col w-full gap-3">

                    {isSwapPage && !initialSettings.hideFrom && <FundingSourcePicker onChange={startOver} />}

                    {/* A caller-supplied destination row implies the labeled
                        Send/Receive layout (it stands in for the built-in
                        ReceivePicker), so the source picker drops its "You send"
                        card styling. */}
                    {/* Source (Pay from) */}
                    {!(isSwapPage && initialSettings.hideFrom && from) && (
                        <PayFromPicker
                            selectedSource={from && fromAsset ? { network: from, token: fromAsset } : null}
                            onSourceChange={(network, token) => {
                                resetSwap(network, token);
                                setFieldValue('from', network, false);
                                setFieldValue('fromAsset', token, true);
                            }}
                            availableRoutes={sourceRoutes}
                            hideDestinationPicker={hideDestinationPicker && !destinationPicker}
                        />
                    )}

                    {/* Destination network/token + recipient address share one "Receive" row */}
                    {
                        destinationPicker
                            ? destinationPicker
                            : !hideDestinationPicker && !(initialSettings.hideTo && destination) && (
                                <ReceivePicker
                                    selectedDestination={destination && toCurrency ? { network: destination, token: toCurrency } : null}
                                    onDestinationChange={(network, token) => {
                                        resetSwap(network, token);
                                        setFieldValue('to', network, false);
                                        setFieldValue('toAsset', token, true);
                                    }}
                                    recipientPicker={<RecipientPicker partner={partner} />}
                                />
                            )
                    }

                    {isSwapPage && sourceNotice && (
                        <p role="status" className="text-sm text-secondary-text">{sourceNotice}</p>
                    )}

                    {isSwapPage && <InlineCalculator />}

                    {isSwapPage && !depositError && showDepositInfo && from && fromAsset && destination && toCurrency && destination_address && (
                        <TransferInstructions
                            sourceNetwork={from}
                            sourceToken={fromAsset}
                            destinationNetwork={destination}
                            destinationToken={toCurrency}
                            destinationAddress={destination_address}
                            refuel={!!refuel || !!swapBasicData?.refuel}
                        />
                    )}

                    {/* Deposit address + QR + fees. When the destination
                        address is integrator-locked, render this in skeleton
                        mode while the swap is being created so the user sees
                        the eventual layout instead of a blank gap. */}
                    {
                        !depositError && (showDepositInfo || lockDestinationAddress) && (
                            <DepositAddressInfo
                                sourceNetwork={from}
                                sourceToken={fromAsset}
                                destinationNetwork={destination}
                                destinationToken={toCurrency}
                                destinationAddress={destination_address}
                                refuel={!!refuel || !!swapBasicData?.refuel}
                                depositAddress={depositAddress}
                                isCreatingSwap={!showDepositInfo}
                                hideCalculator={isSwapPage}
                            />
                        )
                    }

                    {isSwapPage && !depositError && showDepositInfo && <TransferNotes exchange={fromExchange} />}
                    <ValidationError />
                    {blockedAddressError ? (
                        <TransferBlock reasonCode="deposit_actions_unavailable" path="DepositAddressForm"
                            stage="input_transfer" reason={blockedAddressError}>
                            <DepositAddressErrorView message={blockedAddressError} />
                        </TransferBlock>
                    ) : depositError && (
                        <DepositAddressErrorView message={depositError} />
                    )}
                </div >
            </div >
        </Widget.Content >
    );
    const canEnterRecipient = isSwapPage && !!destination && !destination_address && !isProcessing && !isCompleted;
    const actions = (
        <Widget.Footer showPoweredBy={!hidePoweredBy}>
            <div className="flex flex-col gap-2 w-full">
                {canEnterRecipient ? (
                    <EnterAddressButton partner={partner} />
                ) : isSwapPage && isDeclined ? (
                    <SubmitButton type="button" onClick={retryDeposit}>
                        <span>Continue</span>
                    </SubmitButton>
                ) : (
                    <DepositAddressFormButton
                        values={values}
                        isValid={isValid}
                        error={error}
                        isSubmitting={isSubmitting || isRetrying}
                        showDepositInfo={showDepositInfo}
                        depositAddress={depositAddress}
                        isProcessing={isProcessing}
                        isCompleted={isCompleted}
                        hasDepositError={!!depositError}
                        onRetry={retryDeposit}
                        onDepositMore={startOver}
                        labels={isSwapPage ? SWAP_PAGE_LABELS : undefined}
                    />
                )}
                {canUseWallet && !isProcessing && !isCompleted && (
                    <SubmitButton type="button" buttonStyle="secondary" data-ls-action="use_wallet_instead" onClick={switchToWallet}>
                        <span>Use a wallet instead</span>
                    </SubmitButton>
                )}
            </div>
        </Widget.Footer>
    );

    return (
        <Form className="h-full grow flex flex-col flex-1 justify-between w-full gap-3">
            <DepositAddressTransition
                summary={isProcessing && <Suspense fallback={null}><SwapSummary /></Suspense>}
                instructions={!isProcessing && <>{content}{actions}</>}
                processing={isProcessing && <>{content}{actions}</>}
            />
        </Form>
    );
}

export default DepositAddressForm;
