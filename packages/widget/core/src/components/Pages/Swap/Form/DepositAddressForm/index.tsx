import { getDepositAddressError } from '@/lib/depositAddressError';
import { DepositAddressErrorView } from './DepositAddressRecoveryView';
import { TransferBlock } from '../../Withdraw/TransferBlock';
import { SwapStatus } from '@layerswap/widget-types';
import { FC, ReactNode, Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { Form, useFormikContext } from "formik";
import { Widget } from "@/components/Widget/Index";
import { useValidationContext } from "@/context/validationContext";
import { Address as AddressClass } from "@/lib/address/Address";
import useAutoSourceRoute from "@/hooks/useAutoSourceRoute";
import { useSwapDataState, useSwapDataUpdate } from "@/context/swap";
import { useDepositAddressLifecycle } from "@/hooks/useDepositAddressLifecycle";
import { TransactionType } from "@/lib/apiClients/layerSwapApiClient";
import PayFromPicker from "./PayFromPicker";
import DepositAddressInfo from "./DepositAddressInfo";
import DepositAddressFormButton from "./DepositAddressFormButton";
import { DepositAddressTransition } from "./DepositAddressTransition";
import { resolveDepositAddress } from "@/helpers/depositActions";
import { SwapFormValues } from "../SwapFormValues";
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
    /** Destination row shown under the source picker. The deposit widget passes
     * its integrator-constrained picker; without one, the destination was
     * already chosen on the previous step and only the source is shown. */
    destinationPicker?: ReactNode;
    /** Rendered in the swap form's drawer: the user already chose the source, so
     * it is never auto-replaced, and the drawer owns the footer position. */
    inSwapDrawer?: boolean;
};

const DepositAddressForm: FC<Props> = ({ destinationPicker, inSwapDrawer }) => {
    const {
        values, isSubmitting, setFieldValue, submitForm
    } = useFormikContext<SwapFormValues>();

    const { to: destination, destination_address, toAsset: toCurrency, from, fromAsset } = values || {};

    const { isAutoSourceUpdating } = useAutoSourceRoute({ enabled: !inSwapDrawer });

    useEffect(() => {
        setFieldValue('depositMethod', 'deposit_address', true)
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
            swapBasicData.source_network?.name === from?.name &&
            swapBasicData.source_token?.symbol === fromAsset?.symbol &&
            swapBasicData.destination_network?.name === destination?.name &&
            swapBasicData.destination_token?.symbol === toCurrency?.symbol &&
            AddressClass.equals(swapBasicData.destination_address ?? '', destination_address ?? '', destination)
        );
    }, [swapId, swapBasicData, from, fromAsset, destination, toCurrency, destination_address, allFieldsReady]);

    // Auto-create the swap once form is complete. The ref tracks the last
    // attempted (from, fromAsset, to, toAsset, address) tuple so we don't loop:
    // if the just-created swap is then dropped by the stale-swap effect (e.g.
    // because the API echoes the address in a different canonical form), the
    // same key must not be auto-resubmitted. Cleared by explicit user actions
    // like "Deposit more", and whenever the form drops to incomplete (e.g.
    // wallet disconnects) so reconnecting the same wallet re-creates the swap.
    const attemptedKeyRef = useRef<string | null>(null);
    const fieldKey = allFieldsReady
        ? `${from?.name}|${fromAsset?.symbol}|${destination?.name}|${toCurrency?.symbol}|${destination_address?.toLowerCase()}`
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
        if (isAutoSourceUpdating) return;
        if (attemptedKeyRef.current === fieldKey) return;
        attemptedKeyRef.current = fieldKey;
        submitForm();
    }, [fieldKey, swapId, isSubmitting, isValid, submitForm, isAutoSourceUpdating]);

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
    const reportAddressCopied = useDepositAddressLifecycle('DepositAddressForm', showDepositInfo && !!depositAddress);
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
        attemptedKeyRef.current = null;
        setSwapError?.(null);
        setSwapId(undefined);
    };

    const content = isProcessing ? (
        <Suspense fallback={null}>
            <Processing />
        </Suspense>
    ) : (
        <Widget.Content>
            <div className="w-full flex flex-col justify-between flex-1 relative min-h-60">
                <div className="flex flex-col w-full gap-3">
                    <PayFromPicker
                        exchange={values.fromExchange}
                        selectedSource={from && fromAsset ? { network: from, token: fromAsset } : null}
                        onSourceChange={(network, token) => {
                            resetSwap(network, token);
                            // An amount entered for the previous token means nothing in the new one.
                            if (token.symbol !== fromAsset?.symbol) setFieldValue('amount', '', false);
                            setFieldValue('from', network, false);
                            setFieldValue('fromAsset', token, true);
                        }}
                        destinationNetwork={destination?.name}
                        destinationToken={toCurrency?.symbol}
                        hideDestinationPicker={!destinationPicker}
                    />

                    {destinationPicker}

                    {/* Shown in skeleton mode while the swap is being created so the
                        user sees the eventual layout instead of a blank gap. */}
                    {!depositError && (
                        <DepositAddressInfo
                            sourceNetwork={from}
                            sourceToken={fromAsset}
                            destinationNetwork={destination}
                            destinationToken={toCurrency}
                            destinationAddress={destination_address}
                            refuel={!!refuel || !!swapBasicData?.refuel}
                            depositAddress={depositAddress}
                            isCreatingSwap={!showDepositInfo}
                            onCopied={reportAddressCopied}
                        />
                    )}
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
    const actions = (
        <Widget.Footer sticky={!inSwapDrawer}>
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
                onCopied={reportAddressCopied}
                onDepositMore={resetSwap}
            />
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
