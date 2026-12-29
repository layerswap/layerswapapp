import { useCallback, useMemo, useRef, useState } from "react";
import { useSettingsState } from "@/context/settings";
import { UpdateSwapInterface, useSwapDataState, useSwapDataUpdate } from "@/context/swap";
import React from "react";
import ConnectNetwork from "@/components/Pages/Swap/Form/SecondaryComponents/ConnectNetwork";
import { generateSwapInitialValues, generateSwapInitialValuesFromSwap } from "@/lib/generateSwapInitialValues";
import { Partner } from "@/Models/Partner";
import { type ApiError, LSAPIKnownErrorCode } from "@layerswap/widget-types";
import { useInitialSettings } from "@/context/settings";
import useWallet from "@/hooks/useWallet";
import { useAsyncModal } from "@/context/asyncModal";
import { InitialSettings } from "@/Models/InitialSettings";
import { VaulDrawer } from "@layerswap/ui-kit/internal";
import { useBalance } from "@/lib/balances/useBalance";
import { useSelectedAccount } from "@/context/swapAccounts";
// SwapDetails is the post-submit modal content. It transitively imports every
// Withdraw component (Withdraw, Processing, ManualWithdraw, Summary, Wallet
// button common, ...) which was the root of the ~100 KB Withdraw leak onto
// /. Wrapping in React.lazy moves that whole graph into its own chunk that
// only downloads when the user actually submits a swap and the drawer opens.
import { Suspense, lazy } from "react"
import { SwapDetailsSceleton } from "@/components/Common/Sceletons"
import { SwapFormValues } from "./SwapFormValues";
import { useCallbacks } from "@/context/callbackProvider";
import ContractAddressNote from "@/components/Input/Address/ContractAddressNote";
import { useContractAddressStore } from "@/stores/contractAddressStore";
import UrlAddressNote from "@/components/Input/Address/UrlAddressNote";
import { Address } from "@/lib/address/Address";
import ContractAddressValidationCache, { ContractSourceAddressValidationCache } from "./SecondaryComponents/validationError/ContractAddressValidationCache";
import { useGaslessPreferenceStore } from "@/stores/gaslessPreferenceStore";
import { SwapQuote } from "@/lib/apiClients/layerSwapApiClient";
import { FormQuoteReportProvider } from "@/context/formQuote";
import { isVerySlowRoute } from "@/lib/routeSpeed";
import SlowRouteNote from "./SecondaryComponents/SlowRouteNote";
import { lifecycleContextFromForm, lifecycleContextFromSwap, resolveFlowClosedEvent } from "@/lib/swapLifecycle";
import { useResolvedSwapStatus } from "@/hooks/useResolvedSwapStatus";
import SwapForm from './SwapForm';
import { ValidationProvider } from '@/context/validationContext';
const SwapDetails = lazy(() => import("../Withdraw/SwapDetails"))
const DepositAddressForm = lazy(() => import("./DepositAddressForm"))

type NetworkToConnect = {
    DisplayName: string;
    AppURL: string;
}

export default function FormWrapper({ children, partner }: { children?: React.ReactNode, partner?: Partner }) {

    const [showConnectNetworkModal, setShowConnectNetworkModal] = useState(false);
    const [isAddressFromQueryConfirmed, setIsAddressFromQueryConfirmed] = useState(false);
    const dontShowContractWarningRef = useRef(false);
    // Live quote of the rendered form, reported via `useReportFormQuote`; read at submit time only.
    const formQuoteRef = useRef<SwapQuote | undefined>(undefined);
    const reportFormQuote = useCallback((quote: SwapQuote | undefined) => { formQuoteRef.current = quote }, []);

    const [networkToConnect, setNetworkToConnect] = useState<NetworkToConnect>();
    const settings = useSettingsState();
    const { swapBasicData, swapDetails, swapModalOpen } = useSwapDataState()
    // The same resolved status object the Processing panel renders ("Transfer complete",
    // "Transfer failed"); it can lead the API status, so flow_closed reports from it.
    const resolved = useResolvedSwapStatus()
    const sourceNetworkWithTokens = settings.networks.find(n => n.name === swapBasicData?.source_network.name)
    const { getProvider } = useWallet(sourceNetworkWithTokens, "withdrawal")
    const [walletWihdrawDone, setWalletWihdrawDone] = useState(false);
    const selectedSourceAccount = useSelectedAccount("from", swapBasicData?.source_network?.name);
    const { mutate: mutateBalances } = useBalance(selectedSourceAccount?.address, sourceNetworkWithTokens)
    const { onSwapLifecycle, onSwapModalStateChange } = useCallbacks()
    const { getConfirmation } = useAsyncModal();
    const initialSettings = useInitialSettings()
    const { destination_address: destinationAddressFromQuery } = initialSettings
    const { createSwap, setSwapId, setSubmitedFormValues, setSwapModalOpen } = useSwapDataUpdate()
    const { setSwapError } = useSwapDataState()

    const { setConfirmed, isConfirmed, checkContractStatus } = useContractAddressStore();

    const submitSwap = async (values: SwapFormValues) => {
        try {
            await handleCreateSwap({
                setSwapId,
                values,
                setSubmitedFormValues,
                query: initialSettings,
                partner,
                createSwap,
                setShowSwapModal: value => {
                    if (!swapModalOpen) handleShowSwapModal(value)
                },
                setNetworkToConnect,
                setShowConnectNetworkModal,
            })
        }
        catch (error) {
            setSwapError && setSwapError(error?.message || 'Could not create swap')
        }
    }

    const handleSubmit = useCallback(async (values: SwapFormValues) => {
        // form_submitted is emitted by SwapForm before this runs.
        const lifecycleContext = lifecycleContextFromForm(values)

        setSwapError && setSwapError(null)
        useGaslessPreferenceStore.getState().clearGaslessUnavailable()
        const { destination_address, to } = values
        setWalletWihdrawDone(false)

        // The deposit-address step resubmits when its source changes. The route
        // was confirmed on the way in and the drawer is already open.
        if (swapModalOpen && values.depositMethod === 'deposit_address') {
            await submitSwap(values)
            return
        }

        if (
            to &&
            destination_address &&
            destinationAddressFromQuery &&
            Address.equals(destinationAddressFromQuery?.toString(), destination_address, to) &&
            !isAddressFromQueryConfirmed
        ) {
            const provider = to && getProvider(to, 'autofill')
            const isDestAddressConnected = destination_address && provider?.connectedWallets?.some((wallet) => Address.equals(wallet.address, destination_address, to))

            const confirmed = !isDestAddressConnected ? await getConfirmation({
                content: <UrlAddressNote partner={partner} values={values} />,
                submitText: 'Confirm address',
                dismissText: 'Cancel address'
            }) : true

            if (confirmed) {
                setIsAddressFromQueryConfirmed(true)
            }
            else if (!confirmed) {
                onSwapLifecycle({
                    step: 'form_confirmation_cancelled',
                    stage: 'form',
                    outcome: 'cancelled',
                    path: 'DestinationAddressConfirmation',
                    reasonCode: 'destination_address_confirmation_cancelled',
                    ...lifecycleContext,
                })
                return;
            }
        }

        if (destination_address && values.from && values.to && values.to.type === 'evm') {
            const alreadyConfirmed = isConfirmed(destination_address, values.to.name);

            if (!alreadyConfirmed) {
                const { isContractInAnyNetwork, destinationIsContract } = await checkContractStatus(destination_address, values.from, values.to);
                if (isContractInAnyNetwork && !destinationIsContract) {
                    dontShowContractWarningRef.current = false;

                    const handleDontShowAgainChange = (checked: boolean) => {
                        dontShowContractWarningRef.current = checked;
                    };

                    const confirmed = await getConfirmation({
                        content: <ContractAddressNote values={values} onDontShowAgainChange={handleDontShowAgainChange} />,
                        submitText: 'Confirm',
                        dismissText: 'Cancel'
                    });

                    if (confirmed && dontShowContractWarningRef.current) {
                        setConfirmed(destination_address, values.to.name);
                    } else if (!confirmed) {
                        onSwapLifecycle({
                            step: 'form_confirmation_cancelled',
                            stage: 'form',
                            outcome: 'cancelled',
                            path: 'ContractAddressConfirmation',
                            reasonCode: 'contract_address_confirmation_cancelled',
                            ...lifecycleContext,
                        })
                        return;
                    }
                }
            }
        }

        const avgCompletionTime = formQuoteRef.current?.avg_completion_time
        if (isVerySlowRoute(avgCompletionTime)) {
            const confirmed = await getConfirmation({
                content: <SlowRouteNote avgCompletionTime={avgCompletionTime} />,
                submitText: 'Continue',
                dismissText: 'Choose another route'
            });
            if (!confirmed) {
                onSwapLifecycle({
                    step: 'form_confirmation_cancelled',
                    stage: 'form',
                    outcome: 'cancelled',
                    path: 'SlowRouteConfirmation',
                    reasonCode: 'slow_route_confirmation_cancelled',
                    ...lifecycleContext,
                })
                return;
            }
        }

        await submitSwap(values)
    }, [createSwap, initialSettings, partner, swapBasicData, getProvider, settings, setSwapError, onSwapLifecycle, swapModalOpen])

    // Formik has no `enableReinitialize`, so this is read once at mount — memoize
    // to keep post-mount re-renders (wallet events, balance revalidation) from
    // rerunning the extended-route merge and per-token route-plan resolution.
    const initialValues: SwapFormValues = useMemo(() => swapBasicData
        ? generateSwapInitialValuesFromSwap(swapBasicData, swapBasicData.refuel, settings)
        : generateSwapInitialValues(settings, initialSettings, 'cross-chain'),
        [swapBasicData, settings, initialSettings])

    const handleShowSwapModal = useCallback((value: boolean) => {
        setSwapModalOpen(value)
        onSwapModalStateChange(value)
        if (!value) {
            if (swapBasicData) {
                // Synchronous, after onSwapModalStateChange(false): the host's close handler
                // defers its cleanup so this event keeps its journey context.
                onSwapLifecycle({
                    ...resolveFlowClosedEvent(resolved, swapDetails),
                    path: 'SwapModal',
                    status: swapDetails?.status,
                    ...lifecycleContextFromSwap(swapBasicData, swapDetails),
                })
            }
            if (walletWihdrawDone) {
                // Keep the active swap's fee presentation stable through submission.
                // The next form attempt gets the default after this modal closes.
                useGaslessPreferenceStore.getState().resetGaslessPreference()
                mutateBalances()
                setWalletWihdrawDone(false)
            }
        }
    }, [swapBasicData, swapDetails, resolved, walletWihdrawDone, mutateBalances, onSwapLifecycle, onSwapModalStateChange, setSwapModalOpen])


    return <>
        <SwapForm
            mode="cross-chain"
            submitPath="SwapForm"
            initialValues={initialValues}
            validateOnMount={true}
            onSubmit={handleSubmit}
        >
            {({ setFieldValue, setValues, values }) => (
                <>
                    <VaulDrawer
                        show={showConnectNetworkModal}
                        setShow={setShowConnectNetworkModal}
                        header={`${networkToConnect?.DisplayName} connect`}
                        modalId="showNetwork"
                    >
                        <VaulDrawer.Snap id="item-1">
                            {
                                networkToConnect &&
                                <ConnectNetwork NetworkDisplayName={networkToConnect?.DisplayName} AppURL={networkToConnect?.AppURL} />
                            }
                        </VaulDrawer.Snap>
                    </VaulDrawer>
                    <VaulDrawer
                        mode="fitHeight"
                        show={swapModalOpen}
                        setShow={handleShowSwapModal}
                        header='Complete the swap'
                        modalId="showSwap"
                        className="expandContainerHeight">
                        {
                            swapModalOpen ? (
                                <Suspense fallback={<SwapDetailsSceleton />}>
                                    {swapBasicData?.use_deposit_address ? (
                                        <ValidationProvider depositFlow>
                                            <DepositAddressForm inSwapDrawer />
                                        </ValidationProvider>
                                    ) : (
                                        <SwapDetails
                                            type="contained"
                                            partner={partner}
                                            onCancelWithdrawal={() => handleShowSwapModal(false)}
                                            onAdjustAmount={updates => {
                                                const nextValues = { ...values, ...updates };
                                                void setValues(nextValues, true);
                                                setSubmitedFormValues(nextValues);
                                            }}
                                            onWalletWithdrawalSuccess={() => {
                                                setWalletWihdrawDone(true)
                                                setFieldValue('amountMode', 'manual')
                                                setFieldValue('amountPresetPending', false)
                                                setFieldValue('amountPresetError', undefined)
                                                setFieldValue('amount', 0)
                                                mutateBalances()
                                            }}
                                        />
                                    )}
                                </Suspense>
                            ) : null
                        }
                    </VaulDrawer >
                    <FormQuoteReportProvider value={reportFormQuote}>
                        {children}
                    </FormQuoteReportProvider>
                    < ContractAddressValidationCache
                        source_network={values.from}
                        destination_network={values.to}
                        address={values.destination_address}
                    />
                    <ContractSourceAddressValidationCache
                        source_network={values.from}
                        destination_network={values.to}
                    />
                </>
            )
            }
        </SwapForm>
    </>
}

type SubmitProps = {
    values: SwapFormValues;
    query: InitialSettings;
    partner?: Partner;
    setSubmitedFormValues: UpdateSwapInterface['setSubmitedFormValues'];
    setSwapId: UpdateSwapInterface['setSwapId'];

    createSwap: UpdateSwapInterface['createSwap'];
    setShowSwapModal: (value: boolean) => void;
    setNetworkToConnect: (value: NetworkToConnect) => void;
    setShowConnectNetworkModal: (value: boolean) => void;
}

const handleCreateSwap = async ({ query, values, partner, setShowSwapModal, createSwap, setNetworkToConnect, setShowConnectNetworkModal, setSwapId, setSubmitedFormValues }: SubmitProps) => {
    setSubmitedFormValues(values)
    if (values.depositMethod == 'wallet') {
        setSwapId(undefined)
        setShowSwapModal(true)
        return
    }
    try {
        const swap = await createSwap(values, query, partner);
        setSwapId(swap.swap.id)
        setShowSwapModal(true)
    }
    catch (error) {
        const data: ApiError = error?.response?.data?.error
        if (data?.code === LSAPIKnownErrorCode.BLACKLISTED_ADDRESS) {
            throw new Error("You can't transfer to that address. Please double check.")
        }
        else if (data?.code === LSAPIKnownErrorCode.INVALID_ADDRESS_ERROR) {
            throw new Error(`Enter a valid ${values.to?.display_name} address`)
        }
        else if (data?.code === LSAPIKnownErrorCode.UNACTIVATED_ADDRESS_ERROR && values.to) {
            setNetworkToConnect({
                DisplayName: values.to.display_name,
                AppURL: data.metadata.ActivationUrl
            })
            setShowConnectNetworkModal(true);
        } else if (data?.code === LSAPIKnownErrorCode.NETWORK_CURRENCY_DAILY_LIMIT_REACHED) {
            if (data.metadata.AvailableTransactionAmount) {
                throw new Error(`Daily limit of ${values.fromAsset?.asset} transfers from ${values.from?.display_name} is reached. Please try sending up to ${data.metadata.AvailableTransactionAmount} ${values.fromAsset?.asset}.`)
            } else {
                throw new Error(`Daily limit of ${values.fromAsset?.asset} transfers from ${values.from?.display_name} is reached.`)
            }
        } else if (data?.code === "QUOTE_REQUIRES_NO_DEPOSIT_ADDRESS") {
            throw new Error("This route isn't available with a deposit address. Try a different source or destination.")
        }
        else {
            throw new Error(data?.message || error?.message)
        }
    }
}
