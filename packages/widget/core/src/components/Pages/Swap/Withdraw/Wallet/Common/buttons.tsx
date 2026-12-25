import { AmountPresetChangedError } from '@/lib/amountPresets';
import { useCallbacks } from '@/context/callbackProvider';
import { lifecycleContextFromSwap, lifecycleErrorDetails } from '@/lib/swapLifecycle';
import { useClientLayoutEffect } from '@/hooks/useClientLayoutEffect';
import { depositActionsKey, useDepositActionPolling } from '@/hooks/useDepositActionPolling';
import { hasSwapExecutionProgress, hasUnacknowledgedWalletAction } from '@/helpers/swapProgress';
import { gaslessAuthorizationKey, isGaslessCapableRoute, isGaslessDepositWorkflow } from '@/helpers/gasless';
import { isApprovalAction, isDepositWorkflowComplete } from '@/helpers/depositActions';
import { isBatchTransferAction } from '@/helpers/depositActions';
import { executeAtomicBatch } from '@/lib/atomicBatchExecution';
import { resolverService } from '@/lib/resolvers/resolverService';
import { resolveSwapFlow } from '@/components/utils/resolveSwapFlow';
import { isUserRejection } from './isUserRejection';
import { NetworkSwitchError, ensureSourceChain } from './ensureSourceChain';
import type { ActionData } from './sharedTypes';
import { useSWRConfig } from 'swr';
import { SubmitButtonProps } from '@/components/Buttons/submitButton';
import { isDiffByPercent } from '@/components/utils/numbers';
import { useConnectModal } from '@/components/Wallet/WalletModal';
import { useDepositSettings } from '@/context/depositSettings';
import { useInitialSettings, useSettingsState } from '@/context/settings';
import { useSwapDataState, useSwapDataUpdate } from '@/context/swap';
import { useSelectedAccount, useSelectSwapAccount } from '@/context/swapAccounts';
import { useWalletWithdrawalState } from '@/context/withdrawalContext';
import useWallet from '@/hooks/useWallet';
import LayerSwapApiClient, {
    DepositAction,
    SwapBasicData,
    SwapDetails,
    SwapResponse,
} from '@/lib/apiClients/layerSwapApiClient';
import { useBalance } from '@/lib/balances/useBalance';
import { ErrorHandler } from '@/lib/ErrorHandler';
import { resolvePriceImpactValues } from '@/lib/fees';
import useSWRGas from '@/lib/gases/useSWRGas';
import { resolveDepositTransfer } from '@/lib/gases/depositTransfer';
import { useGaslessPreferenceStore } from '@/stores/gaslessPreferenceStore';
import { useDepositSignatureStore, useGaslessAuthorizationStore, useSwapTransactionStore } from '@/stores/swapTransactionStore';
import { walletRequestStore } from '@layerswap/wallet-core';
import type { Wallet } from '@layerswap/widget-types';
import { normalizeWalletErrorCode } from '@layerswap/wallet-core/errors';
import { useWalletRequestRecovery } from '../../Presentation/WalletRequestRecovery';
import { ComponentProps, FC, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWithdrawalExecution } from '../../useWithdrawalExecution';
import { walletWithdrawalValues, withdrawalSelectionKey } from '../../withdrawalHelpers';
import { reportWithdrawalError } from '../../reportWithdrawalError';
import {
    ButtonWrapper,
    ConnectWalletView,
    SendTransactionView,
} from '../../Presentation/WalletActionsView';
import {
    DepositExecutionContext,
    GaslessSigner,
    WalletTransfer,
    executeGaslessAuthorization,
    completeGaslessSubmission,
    executeWalletTransfer,
    isSignAction,
    isTransferAction,
    getActionableDepositAction,
    requiresDepositActionRefresh,
} from './depositExecution';
export {
    ButtonWrapper,
    ChangeNetworkMessage,
} from '../../Presentation/WalletActionsView';

const layerswapApiClient = new LayerSwapApiClient();
const MAX_DEPOSIT_WORKFLOW_ACTIONS = 10;
const NO_NETWORK_SWITCH: ActionData = { isPending: false, isError: false, error: null };
const SWITCH_PROMPT_DELAY_MS = 1000;
const SWITCH_RETRY_DELAY_MS = 10_000;
const SUBMISSION_DETECTION_TIMEOUT_MS = 150_000;
export function useConnectWalletController(props: SubmitButtonProps = {}) {
    const { swapBasicData, swapDetails } = useSwapDataState()
    const { source_network } = swapBasicData || {}
    const [loading, setLoading] = useState(false)
    const [connectError, setConnectError] = useState<string>("")
    const { provider } = useWallet(source_network, 'withdrawal')
    const { connect } = useConnectModal()
    const { onSwapLifecycle } = useCallbacks()

    const clickHandler = useCallback(async () => {
        const lifecycleContext = swapBasicData ? lifecycleContextFromSwap(swapBasicData, swapDetails) : {}
        onSwapLifecycle({
            step: 'wallet_connection_started',
            stage: 'wallet_connection',
            outcome: 'started',
            path: 'ConnectWalletButton',
            provider: provider?.name,
            ...lifecycleContext,
        })
        try {
            setLoading(true)
            setConnectError("")

            if (!provider) throw new Error(`No provider from ${source_network?.name}`)

            const wallet = await connect(provider)
            onSwapLifecycle({
                step: wallet ? 'wallet_connected' : 'wallet_connection_failed',
                stage: 'wallet_connection',
                outcome: wallet ? 'succeeded' : 'cancelled',
                path: 'ConnectWalletButton',
                provider: wallet?.providerName || provider.name,
                reasonCode: wallet ? undefined : 'connection_modal_cancelled',
                ...lifecycleContext,
            })
            return wallet
        }
        catch (e) {
            setConnectError(e.message)
            const rejected = isUserRejection(e)
            const errorDetails = lifecycleErrorDetails(e)
            onSwapLifecycle({
                step: 'wallet_connection_failed',
                stage: 'wallet_connection',
                outcome: rejected ? 'rejected' : 'failed',
                path: 'ConnectWalletButton',
                provider: provider?.name,
                ...errorDetails,
                reasonCode: rejected ? 'user_rejected' : errorDetails.reasonCode,
                ...lifecycleContext,
            })
        }
        finally {
            setLoading(false)
        }
    }, [connect, onSwapLifecycle, provider, source_network?.name, swapBasicData, swapDetails])

    return { ...props, loading, connectError, onConnect: clickHandler, onDismiss: () => setConnectError('') };
}

/** Disconnects the wallet, then reconnects it through the normal connect flow. */
export function useReconnectWalletController(wallet: Wallet | undefined) {
    const connection = useConnectWalletController()
    const selectSourceAccount = useSelectSwapAccount('from')
    const [disconnecting, setDisconnecting] = useState(false)
    const { onConnect: connect } = connection

    const onConnect = useCallback(async () => {
        setDisconnecting(true)
        try {
            await wallet?.disconnect?.()
        } finally {
            setDisconnecting(false)
        }
        const reconnected = await connect()
        // Disconnecting can select another connected wallet; use the one just reconnected.
        if (reconnected) {
            selectSourceAccount({ id: reconnected.id, providerName: reconnected.providerName, address: reconnected.address })
        }
    }, [wallet, connect, selectSourceAccount])

    return { ...connection, loading: connection.loading || disconnecting, onConnect }
}

export const ConnectWalletButton: FC<SubmitButtonProps> = props => <ConnectWalletView {...useConnectWalletController(props)} />;

type ButtonWrapperProps = ComponentProps<typeof ButtonWrapper>;
type SendFromWalletButtonProps = Omit<ButtonWrapperProps, 'onClick'> & {
    errorMessage?: ReactNode;
    error?: boolean;
    walletError?: Error;
    isSignatureError?: boolean;
    onWalletActionError?: (error: unknown) => void;
    clearError?: () => void;
    onClick: WalletTransfer;
    onSign?: GaslessSigner;
    swapData: SwapBasicData;
    refuel: boolean;
};

export function useSendTransactionController({
    error,
    walletError,
    isSignatureError,
    onWalletActionError,
    clearError,
    onClick,
    onSign,
    swapData: swapBasicData,
    refuel,
    ...props
}: SendFromWalletButtonProps, active = true) {
    const { quote, quoteIsLoading, quoteError, swapId, swapDetails, depositActionsResponse, depositActionsError, flow, refuel: refuelData, swapError, setSwapError, walletExecutionStarted, gaslessAuthorization, inputTransactionStatus, presetRevisionNotice } = useSwapDataState()
    const gaslessUnavailable = useGaslessPreferenceStore(s => s.gaslessUnavailable)
    const gaslessErrorMessage = useGaslessPreferenceStore(s => s.gaslessErrorMessage)
    const gaslessFailureStage = useGaslessPreferenceStore(s => s.gaslessFailureStage)
    const gaslessEnabled = useGaslessPreferenceStore(s => s.gaslessEnabled)
    const switchToStandardTransfer = useGaslessPreferenceStore(s => s.switchToStandardTransfer)
    const clearGaslessUnavailable = useGaslessPreferenceStore(s => s.clearGaslessUnavailable)
    const { onWalletWithdrawalSuccess: onWalletWithdrawalSuccess, onCancelWithdrawal, showProgress = true } = useWalletWithdrawalState();
    const {
        createSwap,
        setSwapId,
        setQuoteLoading,
        startFreshSwapAttempt,
        markWalletExecutionStarted,
        acquireWalletExecution,
        setWalletActionExecuting,
    } = useSwapDataUpdate()
    const setSwapTransaction = useSwapTransactionStore(state => state.setSwapTransaction)
    const storedWalletTransaction = useSwapTransactionStore(
        state => swapId ? state.swapTransactions[swapId] : undefined,
    )
    const pendingSubmission = useSwapTransactionStore(
        state => swapId ? !!state.pendingSubmissions?.[swapId] : false,
    )
    const stepTransactions = useSwapTransactionStore(
        state => swapId ? state.stepTransactions[swapId] : undefined,
    )
    const acceptedBatch = storedWalletTransaction?.kind === 'atomic-batch'
        && !!storedWalletTransaction.providerSubmissionAccepted && !storedWalletTransaction.hash
    const initialSettings = useInitialSettings()
    const { onSwapLifecycle } = useCallbacks()

    const selectedSourceAccount = useSelectedAccount("from", swapBasicData.source_network?.name);

    const { networks } = useSettingsState()
    const networkWithTokens = swapBasicData.source_network && networks.find(n => n.name === swapBasicData.source_network?.name)
    const { balances } = useBalance(active ? selectedSourceAccount?.address : undefined, networkWithTokens)

    const { wallets } = useWallet(swapBasicData.source_network, 'withdrawal')
    const selectedWallet = (selectedSourceAccount?.provider?.connectedWallets ?? wallets).find(wallet => wallet.id === selectedSourceAccount?.id)
    const selectionKey = withdrawalSelectionKey(swapBasicData.source_network.name, selectedSourceAccount, selectedWallet)
    const { begin: beginExecution, loading, inFlight: executionInFlight, scope: executionScope } = useWithdrawalExecution(selectionKey, acquireWalletExecution)
    const selectedWalletRef = useRef(selectedWallet)
    useClientLayoutEffect(() => { selectedWalletRef.current = selectedWallet }, [selectedWallet])
    const depositTransfer = resolveDepositTransfer(getActionableDepositAction(depositActionsResponse), networkWithTokens, swapBasicData.source_token, selectedSourceAccount?.address)
    const { gasData } = useSWRGas(selectedSourceAccount?.address, networkWithTokens, swapBasicData.source_token,
        depositTransfer?.amount ?? swapBasicData.requested_amount, undefined, { enabled: active, transaction: depositTransfer?.transaction })
    const [actionStateText, setActionStateText] = useState<string | undefined>()
    const [observationNow, setObservationNow] = useState(Date.now)
    const firstObservedAt = useMemo(() => Date.now(), [swapId])
    const awaitingSubmission = pendingSubmission || acceptedBatch
    const submittedAt = storedWalletTransaction?.timestamp ?? firstObservedAt
    const submissionTimedOut = awaitingSubmission && observationNow - submittedAt >= SUBMISSION_DETECTION_TIMEOUT_MS
    useEffect(() => {
        if (!awaitingSubmission || loading) return
        setObservationNow(Date.now())
        const timeout = setTimeout(() => setObservationNow(Date.now()), Math.max(0, SUBMISSION_DETECTION_TIMEOUT_MS - (Date.now() - submittedAt)))
        return () => clearTimeout(timeout)
    }, [awaitingSubmission, loading, submittedAt])
    const [networkSwitch, setNetworkSwitch] = useState<ActionData & { cancel?: () => boolean }>(NO_NETWORK_SWITCH)
    const [walletRequestPending, setWalletRequestPending] = useState(false)
    const [walletRequestSequence, setWalletRequestSequence] = useState(0)
    const [criticalConfirmation, setCriticalConfirmation] = useState<SwapResponse>()
    const [workflowState, setWorkflowState] = useState<{ swapId: string, actions: DepositAction[], swapData?: SwapDetails }>()
    // A saved swap keeps its backend mode when reopened. Only a preference
    // changed in this view can request a replacement before submission.
    const reviewedGaslessPreference = useRef(gaslessEnabled)
    const previousWalletChainId = useRef(selectedWallet?.chainId)
    const expectedSourceChainSwitch = useRef<{ signal: AbortSignal, chainId: string | number } | undefined>(undefined)
    const wasActive = useRef(active);
    useClientLayoutEffect(() => {
        const becameEligible = active && !wasActive.current;
        wasActive.current = active;
        if (!becameEligible || executionInFlight.current) return;
        setActionStateText(undefined);
        setNetworkSwitch(NO_NETWORK_SWITCH);
        setCriticalConfirmation(undefined);
        setWorkflowState(undefined);
        setWalletRequestPending(false);
        clearError?.();
    }, [active]);
    const createSwapForCurrentSelection = useRef(createSwap)
    useClientLayoutEffect(() => {
        // A successful switch refreshes the provider's wallet selection and callback.
        createSwapForCurrentSelection.current = createSwap
    }, [createSwap])
    useClientLayoutEffect(() => {
        setWalletRequestPending(false)
    }, [selectionKey])
    useClientLayoutEffect(() => {
        const chainId = selectedWallet?.chainId
        if (chainId === previousWalletChainId.current) return
        previousWalletChainId.current = chainId
        const expectedSwitch = expectedSourceChainSwitch.current
        expectedSourceChainSwitch.current = undefined
        // Our own source-chain switch can be reported before or after its promise
        // settles. Keep that execution alive; other chain changes cancel future prompts.
        if (expectedSwitch && expectedSwitch.signal === executionScope.current?.signal && chainId == expectedSwitch.chainId) return
        executionScope.current?.abort()
        executionScope.current = new AbortController()
    }, [selectedWallet?.chainId])
    const { mutate: mutateCache } = useSWRConfig()
    const { data: polledDepositActions, refresh: refreshDepositActions, waitForTransition: waitForSwapActionTransition } =
        useDepositActionPolling(active || loading ? swapId : undefined, selectedSourceAccount?.address, loading)

    const activeWorkflowState = workflowState && workflowState.swapId === swapId ? workflowState : undefined
    // Whole-swap polling can lag creation; confirm the quote for the swap being executed.
    const activeCriticalConfirmation = criticalConfirmation?.swap.id === swapId ? criticalConfirmation : undefined
    const displayedQuote = activeCriticalConfirmation?.quote ?? quote
    const displayedRefuel = activeCriticalConfirmation ? activeCriticalConfirmation.refuel : refuelData
    const depositActions = polledDepositActions ?? activeWorkflowState?.actions ?? depositActionsResponse
    const { actionButtonText } = useDepositSettings()

    const hasProgress = useMemo(() => hasSwapExecutionProgress({
        swapDetails,
        depositActions,
        gaslessAuthorization,
    }), [swapDetails, depositActions, gaslessAuthorization])
    const gaslessCapable = isGaslessCapableRoute({
        depositMethod: swapBasicData.use_deposit_address ? 'deposit_address' : 'wallet',
        supportsGaslessDeposit: swapBasicData.source_token?.supports_gasless_deposit,
        sourceTokenContract: swapBasicData.source_token?.contract,
        gaslessStandard: swapBasicData.source_token?.gasless_standard,
        sourceIsSupported: !!selectedWallet?.asSourceSupportedNetworks?.includes(swapBasicData.source_network.name),
        sourceAddress: selectedSourceAccount?.address,
    })
    const desiredGasless = gaslessEnabled && gaslessCapable
    const currentGasless = isGaslessDepositWorkflow(depositActions)
    const walletActionFeedback = useMemo(() => ({
        swapId,
        loading,
        actionStateText,
        error: walletError,
        failed: error,
        isSignatureError,
        showSwapProgress: flow?.showSwapProgress ?? false,
    }), [swapId, loading, actionStateText, walletError, error, isSignatureError,
        swapBasicData.use_deposit_address, swapBasicData.source_network.type,
        swapBasicData.source_network.name, swapBasicData.source_token.contract,
        swapBasicData.destination_network?.name, desiredGasless, flow?.showSwapProgress]);


    const priceImpactValues = useMemo(() => displayedQuote ? resolvePriceImpactValues(displayedQuote, refuel ? displayedRefuel : undefined) : undefined, [displayedQuote, refuel, displayedRefuel]);
    const criticalMarketPriceImpact = useMemo(() => priceImpactValues?.criticalMarketPriceImpact, [priceImpactValues]);

    const hasRecordedWalletAction = () => hasUnacknowledgedWalletAction({
        transaction: swapId ? useSwapTransactionStore.getState().swapTransactions[swapId] : undefined,
        authorizationReceipt: swapId ? useGaslessAuthorizationStore.getState().authorizations[swapId] : undefined,
        signatureReceipt: swapId ? useDepositSignatureStore.getState().signatures[swapId] : undefined,
        pendingSubmission: swapId ? useSwapTransactionStore.getState().pendingSubmissions?.[swapId] : undefined,
        transactionStatus: inputTransactionStatus, gaslessAuthorization, depositActions,
    })
    const executeWorkflow = async (requestFreshSwap = false) => {
        // A standard fallback changes the preference before starting this invocation.
        const executionGaslessEnabled = useGaslessPreferenceStore.getState().gaslessEnabled
        const executionDesiredGasless = executionGaslessEnabled && gaslessCapable
        const attempt = beginExecution()
        if (!attempt) return
        const { signal } = attempt
        const receipts = useSwapTransactionStore.getState()
        const requiresReconciliation = swapId && hasUnacknowledgedWalletAction({
            transaction: receipts.swapTransactions[swapId],
            pendingSubmission: receipts.pendingSubmissions?.[swapId], transactionStatus: inputTransactionStatus,
        })
        const requestWallet = async <T,>(request: () => Promise<T>): Promise<T> => {
            signal.throwIfAborted()
            setWalletRequestSequence(walletRequestStore.getSnapshot()?.sequence ?? 0)
            setWalletRequestPending(true)
            try {
                return await request()
            } finally {
                if (!signal.aborted) setWalletRequestPending(false)
            }
        }
        // A backend-failed workflow (including an expired quote) needs a new swap.
        // Wallet rejections leave actions actionable and still retry the same swap.
        // Read submission markers at click time; they may have arrived since render.
        const workflowFailed = depositActions?.some(action => action.status === 'failed')
        const flowPreferenceChanged = !!swapId
            && executionGaslessEnabled !== reviewedGaslessPreference.current
            && currentGasless !== undefined
            && currentGasless !== executionDesiredGasless
        const forceNewSwap = (requestFreshSwap || flowPreferenceChanged || workflowFailed)
            && !hasRecordedWalletAction() && !hasSwapExecutionProgress({
                swapDetails,
                depositActions,
                gaslessAuthorization,
            })
        let executionSwapId = forceNewSwap ? undefined : swapId
        try {
            if (requiresReconciliation && executionSwapId) {
                // Observation belongs to backend polling. A second click must never
                // ask the wallet for status or submit an uncertain transaction again.
                clearError?.()
                setSwapError?.(null)
                return
            }
            if (!selectedSourceAccount) {
                throw new Error('Selected source account is undefined')
            }
            if (!selectedWallet?.isActive) {
                throw new Error('Wallet is not active')
            }

            setWalletRequestPending(false)
            setActionStateText(undefined)
            setNetworkSwitch(NO_NETWORK_SWITCH)
            clearError?.()
            setSwapError?.("")
            if (forceNewSwap && swapId) {
                useGaslessAuthorizationStore.getState().removeGaslessAuthorization(swapId)
                useDepositSignatureStore.getState().removeDepositSignature(swapId)
            }
            let swapData: SwapDetails | undefined = forceNewSwap ? undefined : activeWorkflowState?.swapData ?? swapDetails
            let activeDepositActions = forceNewSwap ? undefined : depositActions;

            if (!executionSwapId || !swapData) {
                setActionStateText("Preparing swap…")
                startFreshSwapAttempt()
                setWorkflowState(undefined)
                setCriticalConfirmation(undefined)

                const swapValues = walletWithdrawalValues(swapBasicData, refuel)

                const newSwapData = await createSwapForCurrentSelection.current(swapValues, initialSettings).catch((e: any) => {
                    signal.throwIfAborted()
                    // A revised preset is a review step for the handler below, not a creation failure.
                    if (e instanceof AmountPresetChangedError) throw e
                    // Failed gasless attempt is surfaced as the switch prompt, not a raw API error.
                    if (useGaslessPreferenceStore.getState().gaslessUnavailable) {
                        setSwapError?.(null)
                    } else {
                        setSwapError?.(e?.response?.data?.error?.message || e?.message || 'Could not create swap')
                    }
                    throw e
                });
                signal.throwIfAborted()
                const newSwapId = newSwapData?.swap?.id;
                if (!newSwapId) {
                    throw new Error('Swap ID is undefined');
                }

                executionSwapId = newSwapId
                reviewedGaslessPreference.current = executionGaslessEnabled
                // The shared summary and progress panel need the same creation
                // response before the independent swap poll has caught up.
                await mutateCache(`/swaps/${newSwapId}?exclude_deposit_actions=true`, { data: newSwapData }, false)
                if (newSwapData.deposit_actions) {
                    await mutateCache(depositActionsKey(newSwapId, selectedSourceAccount.address), { data: newSwapData.deposit_actions }, false)
                }
                signal.throwIfAborted()
                setWorkflowState({ swapId: newSwapId, actions: newSwapData.deposit_actions ?? [], swapData: newSwapData.swap })
                setSwapId(newSwapId)

                const priceImpactValues = newSwapData.quote ? resolvePriceImpactValues(newSwapData.quote, newSwapData.refuel) : undefined;

                if (priceImpactValues?.criticalMarketPriceImpact) {
                    setCriticalConfirmation(newSwapData)
                    return
                }

                if (newSwapData.quote && !newSwapData.deposit_actions?.some(isBatchTransferAction)
                    && isDiffByPercent(quote?.receive_amount, newSwapData.quote.receive_amount, 2)) {
                    setActionStateText("Updating quote…")
                    setQuoteLoading(true)
                    try {
                        // Cancellation ends the pause immediately.
                        await new Promise<void>(resolve => {
                            const done = () => { clearTimeout(timer); signal.removeEventListener('abort', done); resolve() }
                            const timer = setTimeout(done, 3500)
                            signal.addEventListener('abort', done, { once: true })
                        })
                    } finally {
                        setQuoteLoading(false)
                    }
                    signal.throwIfAborted()
                }
                swapData = newSwapData.swap
                activeDepositActions = newSwapData.deposit_actions;
            } else {
                // A signature or prepared transaction may have expired while the user
                // paused or rejected a prompt. Never retry the cached action payload.
                setActionStateText("Refreshing swap…")
                const refreshed = await refreshDepositActions(executionSwapId, selectedSourceAccount.address)
                signal.throwIfAborted()
                activeDepositActions = refreshed
                if (activeDepositActions) {
                    setWorkflowState({ swapId: executionSwapId, actions: activeDepositActions, swapData })
                }
            }
            if (!activeDepositActions?.length) {
                throw new Error('No deposit actions')
            }

            if (!swapData) {
                throw new Error('No swap data')
            }
            if (activeDepositActions.some(isBatchTransferAction) && activeDepositActions.length !== 1) {
                throw new Error('Atomic workflow must contain all calls without a separate approval or permit prompt')
            }

            signal.throwIfAborted()
            markWalletExecutionStarted(swapData.id)

            const savedApproval = useSwapTransactionStore.getState().stepTransactions[swapData.id]?.approve
            if (savedApproval && !savedApproval.confirmed && !isDepositWorkflowComplete(activeDepositActions)) {
                // A timeout or closed screen must not send the same pending
                // approval again. Reconcile its receipt before continuing.
                setActionStateText('Confirming approval…')
                const approvalAction = activeDepositActions.find(action => action.step === 'approve') ?? { step: 'approve' }
                const transition = await waitForSwapActionTransition({
                    swapId: swapData.id,
                    sourceAddress: selectedSourceAccount.address,
                    previousAction: approvalAction,
                    approvalTransaction: { hash: savedApproval.hash, network: (approvalAction.network ?? swapBasicData.source_network).name },
                    signal,
                })
                signal.throwIfAborted()
                activeDepositActions = transition.actions
                setWorkflowState({ swapId: swapData.id, actions: activeDepositActions, swapData })
            }

            // Follow the server's workflow without another click. Later responses
            // can reveal additional actions, so bound wallet requests independently
            // of the initial response to stop repeated transitions.
            let authorizedValidBefore: number | undefined
            for (let executedActions = 0; ; executedActions++) {
                signal.throwIfAborted()
                const currentAction = getActionableDepositAction(activeDepositActions)
                const executionFlow = resolveSwapFlow({
                    swapData: swapBasicData, depositActions: activeDepositActions,
                    transaction: useSwapTransactionStore.getState().swapTransactions[swapData.id],
                })
                if (currentAction && executionFlow.resolution === 'unsupported') {
                    throw new Error('This swap action is not supported. Refresh the swap before confirming in your wallet.')
                }
                if (!currentAction) {
                    const failedStep = activeDepositActions.find(action => action.status === 'failed')
                    if (failedStep) throw new Error(failedStep.detail || 'The swap action failed')
                    if (isDepositWorkflowComplete(activeDepositActions)) {
                        if (activeDepositActions.some(isBatchTransferAction)) throw new Error('Waiting for batch receipts or a backend input transaction before continuing.')
                        // Server action completion can revert before funds are submitted.
                        // Only wallet transfer or confirmed gasless submission may clear
                        // the containing form and the signature needed to resume.
                        return
                    }
                }
                if (currentAction && executedActions >= MAX_DEPOSIT_WORKFLOW_ACTIONS) {
                    throw new Error('The swap workflow has more actions than expected')
                }

                if (currentAction) {
                    let switchPrompt: ReturnType<typeof setTimeout> | undefined
                    let retryPrompt: ReturnType<typeof setTimeout> | undefined
                    const cancel = () => {
                        if (retryPrompt === undefined || !attempt.isCurrent()) return false
                        executionScope.current?.abort()
                        executionScope.current = new AbortController()
                        const expected = expectedSourceChainSwitch.current
                        if (expected?.signal === signal) expected.signal = executionScope.current.signal
                        attempt.finish()
                        return true
                    }
                    try {
                        await requestWallet(() => ensureSourceChain({
                            wallet: selectedWalletRef.current ?? selectedWallet,
                            network: currentAction.network ?? swapBasicData.source_network,
                            switchChain: selectedSourceAccount.provider.switchChain,
                            ensureChain: selectedSourceAccount.provider.ensureChain,
                            signal,
                            context: lifecycleContextFromSwap(swapBasicData, swapData),
                            path: 'SendTransactionButton',
                            onLifecycle: onSwapLifecycle,
                            onSwitchStart: () => {
                                const chainId = (currentAction.network ?? swapBasicData.source_network).chain_id
                                if (chainId != null && chainId !== '') {
                                    expectedSourceChainSwitch.current = { signal, chainId }
                                }
                                switchPrompt = setTimeout(() => {
                                    if (signal.aborted) return
                                    setActionStateText("Switching network")
                                    setNetworkSwitch({ isPending: true, isError: false, error: null })
                                }, SWITCH_PROMPT_DELAY_MS)
                                retryPrompt = setTimeout(() => {
                                    if (!signal.aborted) setNetworkSwitch(current => ({ ...current, cancel }))
                                }, SWITCH_RETRY_DELAY_MS)
                            },
                        }))
                    } catch (error) {
                        if (!signal.aborted) expectedSourceChainSwitch.current = undefined
                        throw error
                    } finally {
                        clearTimeout(switchPrompt)
                        clearTimeout(retryPrompt)
                        retryPrompt = undefined
                        if (!signal.aborted) setNetworkSwitch(NO_NETWORK_SWITCH)
                    }

                    signal.throwIfAborted()
                }

                const executionContext: DepositExecutionContext = {
                    swapData,
                    depositActions: activeDepositActions,
                    swapBasicData,
                    selectedWallet,
                    sourceAddress: selectedSourceAccount.address,
                    layerswapApiClient,
                    signal,
                    setActionStateText: text => { if (!signal.aborted) setActionStateText(text) },
                    setSwapTransaction,
                    invalidateGaslessAuthorization: async () => {
                        await mutateCache(gaslessAuthorizationKey(swapData.id), undefined, { revalidate: false })
                    },
                    cacheGaslessAuthorization: authorization => {
                        void mutateCache(gaslessAuthorizationKey(swapData.id), { data: authorization }, { revalidate: false })
                    },
                    setSwapError: value => { if (!signal.aborted) setSwapError?.(value) },
                    onSuccess: () => {
                        if (signal.aborted) {
                            return
                        }

                        // Submission has been consumed; optional catchup must not retain the wallet screen.
                        setWalletActionExecuting(false)
                        attempt.release()
                        onWalletWithdrawalSuccess?.()
                    },
                    onLifecycle: onSwapLifecycle,
                }

                let approvalTransaction: { network: string; hash: string } | undefined
                if (currentAction && isBatchTransferAction(currentAction)) {
                    const executionModeChanged = executionGaslessEnabled !== useGaslessPreferenceStore.getState().gaslessEnabled
                    // The prepared backend plan keeps its mode after reload,
                    // independently of the next form's default gasless preference.
                    if (executionModeChanged) {
                        throw new Error('Execution mode changed. Refresh the swap before submitting the atomic batch.')
                    }
                    const provider = resolverService.getTransferResolver().getAtomicBatchProvider({ ...(currentAction.network ?? swapBasicData.source_network), token: swapBasicData.source_token })
                    if (!provider) throw new Error('This wallet has no atomic batch provider')
                    try {
                        await executeAtomicBatch(executionContext, currentAction, {
                            ...provider,
                            submit: request => requestWallet(() => provider.submit(request)),
                        })
                    } catch (error) {
                        // Atomic batches bypass the transfer/sign handlers that own the visible wallet error.
                        if (!signal.aborted) {
                            onWalletActionError?.(error)
                        }
                        throw error
                    }
                    return
                } else if (currentAction && isSignAction(currentAction)) {
                    if (!onSign) throw new Error('This wallet cannot sign the requested authorization')
                    authorizedValidBefore = await executeGaslessAuthorization(executionContext, action => requestWallet(() => onSign(action)), currentAction)
                } else if (currentAction && isTransferAction(currentAction)) {
                    const hash = await executeWalletTransfer(executionContext, transfer => requestWallet(() => onClick(transfer)), currentAction)
                    if (isApprovalAction(currentAction)) {
                        approvalTransaction = { hash, network: (currentAction.network ?? swapBasicData.source_network).name }
                    }
                }

                signal.throwIfAborted()
                if (currentAction && !requiresDepositActionRefresh(currentAction)) return

                setActionStateText(currentAction && isApprovalAction(currentAction) ? 'Confirming approval…' : 'Preparing transaction…')
                const transition = await waitForSwapActionTransition({
                    swapId: swapData.id,
                    sourceAddress: selectedSourceAccount.address,
                    previousAction: currentAction ?? activeDepositActions.find(action => action.step === 'sign') ?? activeDepositActions[0],
                    approvalTransaction,
                    signal,
                })
                signal.throwIfAborted()
                if (transition.authorization) {
                    completeGaslessSubmission(executionContext, transition.authorization, authorizedValidBefore)
                    return
                }
                activeDepositActions = transition.actions
                setWorkflowState({ swapId: swapData.id, actions: activeDepositActions, swapData })
            }
        }
        catch (e) {
            if (signal.aborted) return
            // A revised preset is a review step, not a failure: the context already shows
            // the new amount and its notice, and the same action sends it.
            if (e instanceof AmountPresetChangedError) return
            if (e instanceof NetworkSwitchError) {
                if (onWalletActionError && normalizeWalletErrorCode(e.cause) === 'unauthorized') {
                    onWalletActionError(e.cause)
                    return
                }
                // Keep the prepared swap intact; retry refreshes it before asking the wallet again.
                setNetworkSwitch({ isPending: false, isError: true, error: e })
                return
            }
            if (isUserRejection(e)) {
                setSwapError?.(null)
                return
            }
            const error = e as Error;
            if (!useGaslessPreferenceStore.getState().gaslessUnavailable) {
                setSwapError?.(error.message || 'Could not complete the swap action')
            }
            reportWithdrawalError(error, {
                swapId: executionSwapId,
                fromAddress: selectedSourceAccount?.address,
                toAddress: swapBasicData?.destination_address
            });

            const walletBalance = balances?.find(b => b?.network === swapBasicData.source_network?.name && b?.token === swapBasicData.source_token?.symbol)
            const gasFee = gasData?.maxFee ?? gasData?.gas
            if (walletBalance?.isNativeCurrency && gasFee && walletBalance?.amount != null) {
                const requestedAmount = Number(swapBasicData.requested_amount)
                const difference = walletBalance.amount - requestedAmount
                if (difference >= 0 && difference < 5 * gasFee) {
                    ErrorHandler({
                        type: 'GasMiscalculation',
                        cause: error,
                        message: (e as Error)?.message,
                        name: (e as Error)?.name,
                        requestedAmount,
                        walletBalance: walletBalance.amount,
                        calculatedGas: gasFee,
                        difference,
                        network: swapBasicData.source_network?.name,
                        token: swapBasicData.source_token?.symbol,
                    })
                }
            }
        }
        finally {
            attempt.finish()
        }
    }

    const handleClick = () => {
        if (loading && !networkSwitch.cancel?.()) return
        if (error || swapError || depositActionsError || networkSwitch.isError || networkSwitch.cancel) {
            onSwapLifecycle({
                step: 'retry_requested',
                stage: 'wallet_action',
                outcome: 'started',
                path: 'SendTransactionButton',
                reasonCode: 'wallet_action_retry',
                ...lifecycleContextFromSwap(swapBasicData, swapDetails),
            })
        }

        return executeWorkflow()
    }
    const handleCriticalContinue = () => {
        setCriticalConfirmation(undefined)
        return executeWorkflow(false)
    }

    const retryGasless = () => {
        onSwapLifecycle({
            step: 'retry_requested',
            stage: 'wallet_action',
            outcome: 'started',
            path: 'SendTransactionButton',
            reasonCode: 'retry_gasless',
            ...lifecycleContextFromSwap(swapBasicData, swapDetails),
        })
        clearGaslessUnavailable()
        setSwapError?.(null)
        executeWorkflow(true)
    }

    const switchToStandard = () => {
        // A signature or submission can arrive after render but before this click.
        // Keep the preference and existing swap intact while either can move funds.
        if (executionInFlight.current || hasRecordedWalletAction() || hasSwapExecutionProgress({
            swapDetails,
            depositActions,
            gaslessAuthorization,
        })) return

        onSwapLifecycle({
            step: 'retry_requested',
            stage: 'wallet_action',
            outcome: 'started',
            path: 'SendTransactionButton',
            reasonCode: 'switch_to_standard_transfer',
            ...lifecycleContextFromSwap(swapBasicData, swapDetails),
        })
        switchToStandardTransfer()
        setSwapError?.(null)
        return executeWorkflow(true)
    }

    const handleCancelWithdrawal = () => {
        onSwapLifecycle({
            step: 'retry_requested',
            stage: 'form',
            outcome: 'started',
            path: 'CriticalMarketPriceImpact',
            reasonCode: 'select_another_route',
            ...lifecycleContextFromSwap(swapBasicData, swapDetails),
        })
        onCancelWithdrawal?.()
    }

    const walletRequestRecovery = useWalletRequestRecovery({ wallet: selectedWallet, active: active && walletRequestPending, afterSequence: walletRequestSequence });
    return {
            showProgress,
            ...props,
            flow: flow,
            quote: displayedQuote,
            quoteIsLoading: quoteIsLoading,
            quoteError: !!quoteError,
            loading: loading,
            pendingSubmission: pendingSubmission || acceptedBatch,
            submissionTimedOut,
            submissionAccepted: !!storedWalletTransaction?.hash || acceptedBatch,
            walletExecutionStarted: walletExecutionStarted,
            isDisabled: !!storedWalletTransaction?.hash,
            networkSwitch: networkSwitch,
            retryNetworkSwitch: networkSwitch.cancel && loading && !awaitingSubmission && !storedWalletTransaction?.hash ? handleClick : undefined,
            walletRequestRecovery,
            sourceNetworkName: swapBasicData.source_network.display_name,
            actionStateText: actionStateText,
            actionButtonText: storedWalletTransaction?.hash ? 'Transaction submitted'
                : actionButtonText ?? flow?.actionButtonText,
            showSwapProgress: walletActionFeedback.showSwapProgress,
            depositActions: depositActions,
            stepTransactions: stepTransactions,
            error: error,
            swapError: !!(swapError || depositActionsError),
            amountRevisionNotice: presetRevisionNotice,
            swapId: swapId,
            criticalMarketPriceImpact: criticalMarketPriceImpact,
            showCriticalMarketPriceImpactButtons: !!activeCriticalConfirmation,
            priceImpactValues: priceImpactValues,
            gaslessUnavailable: gaslessUnavailable,
            gaslessErrorMessage: gaslessErrorMessage ?? undefined,
            gaslessFailureStage: gaslessFailureStage,
            canSwitchToStandard: !hasProgress && !hasRecordedWalletAction(),
            handleClick: handleClick,
            handleCriticalContinue: handleCriticalContinue,
            retryGasless: retryGasless,
            switchToStandard: switchToStandard,
            onCancelWithdrawal: handleCancelWithdrawal,
            walletActionFeedback,
    };
}

export const SendTransactionButton: FC<SendFromWalletButtonProps> = props => {
    const model = useSendTransactionController(props);
    const { reportWalletActionFeedback } = useSwapDataUpdate();
    useClientLayoutEffect(() => reportWalletActionFeedback(model.walletActionFeedback), [reportWalletActionFeedback, model.walletActionFeedback]);
    return <SendTransactionView {...model} />;
};
