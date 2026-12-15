import { widgetTelemetry } from '@/lib/widgetTelemetry';
import { baseUnitsToNumber, displayUnits, formatUnits, tryParseUnits } from '@layerswap/utils';
import { NetworkType } from '@layerswap/widget-types';
import { Widget } from '@/components/Widget/Index';
import { useSettingsState } from '@/context/settings';
import { useSwapDataState, useSwapDataUpdate } from '@/context/swap';
import { useSelectedAccount } from '@/context/swapAccounts';
import { isDepositAddressSwap } from '@/helpers/swapFlow';
import { transformSwapDataToQuoteArgs, useQuoteData } from '@/hooks/useFee';
import { useBalance } from '@/lib/balances/useBalance';
import { resolveGasWarning } from '@/lib/gases/resolveGasWarning';
import useSWRGas from '@/lib/gases/useSWRGas';
import { resolveMaxAllowedAmount } from '@/components/Input/Amount/helpers';
import { amountPresetSource, isAmountPreset } from '@/lib/amountPresets';
import { resolveDepositTransfer } from '@/lib/gases/depositTransfer';
import type { JSX } from 'react';
import { FC, useCallback, useMemo, useRef } from 'react';
import { AdjustAmountButton } from '../Form/SecondaryComponents/validationError/AdjustAmountButton';
import { RefreshBalanceButton } from '../Form/SecondaryComponents/validationError/RefreshBalanceButton';
import type { SwapFormValues } from '../Form/SwapFormValues';
import {
    BalanceWarningView,
    GasWarningView,
} from './Presentation/BalanceWarningView';
import WalletTransferButton from './WalletTransferButton';
import { WalletActionTransition } from './Presentation/WalletActionTransition';
import { lifecycleContextFromSwap } from '@/lib/swapLifecycle';
import { TransferBlock } from './TransferBlock';
import { useHasSubmittedTransfer } from '@/hooks/useHasSubmittedTransfer';
import { type ObservedLifecycleEvent, useLifecycleObservation } from '@/hooks/useLifecycleObservation';
import { getActionableDepositAction, isApprovalAction } from '@/helpers/depositActions';
import { isGaslessDepositWorkflow } from '@/helpers/gasless';
import { useIsGaslessActive } from '@/hooks/useIsGaslessActive';
import { useSelectedSourceWallet } from '@/hooks/useSelectedSourceWallet';
import { useExtendedRoutesStore } from '@/stores/extendedRoutesStore';

// "Transfer screen shown": reported once while the screen is visible, before any swap exists.
const AWAITING_WALLET_ACTION: ObservedLifecycleEvent = {
    step: 'awaiting_wallet_action',
    stage: 'wallet_action',
    outcome: 'pending',
    path: 'Withdraw',
    action: 'send_from_wallet',
}

export function useWithdrawBalance(active = true, adjustFormAmount?: (updates: SwapFormValues) => void) {
    const { swapBasicData, swapDetails, swapId, flow, amountPresetLocked, depositActionsResponse, refuel, quoteIsLoading } =
        useSwapDataState();
    const { startFreshSwapAttempt, canAdjustAmount } = useSwapDataUpdate();
    const hasSubmittedTransfer = useHasSubmittedTransfer();
    const draftGasless = useIsGaslessActive(swapBasicData);
    // Created swaps follow their execution plan even if the draft preference changed.
    const gaslessWorkflow = isGaslessDepositWorkflow(depositActionsResponse);
    const isGaslessExecution = swapId
        ? (gaslessWorkflow ?? flow?.kind === 'gasless-deposit')
        : draftGasless;

    const { networks, sourceRoutes, destinationRoutes } = useSettingsState();
    const source_network =
        swapBasicData?.source_network &&
        networks.find((n) => n.name === swapBasicData?.source_network?.name);
    const selectedSourceAccount = useSelectedAccount(
        'from',
        source_network?.name,
    );

    const { balances, mutate, isLoading } = useBalance(
        active ? selectedSourceAccount?.address : undefined,
        source_network,
        { refreshInterval: 20000, dedupeInterval: 20000 },
    );
    const walletBalance =
        source_network &&
        balances?.find(
            (b) =>
                b?.network === source_network?.name &&
                b?.token === swapBasicData?.source_token?.symbol,
        );
    const walletBalanceAmount = walletBalance?.amount;
    // Extended routes debit the gross amount from the provider account. The
    // backend action funds a different network after the provider's fee.
    const record = useExtendedRoutesStore(state => swapId ? state.records[swapId] : undefined);
    const isExtendedSource = record && swapBasicData
        && record.extendedNetwork === swapBasicData.source_network.name
        && record.extendedToken === swapBasicData.source_token.symbol;
    const action = isExtendedSource ? undefined : getActionableDepositAction(depositActionsResponse);
    const depositTransfer = resolveDepositTransfer(action, source_network, swapBasicData?.source_token, selectedSourceAccount?.address);
    const gasTransaction = depositTransfer?.transaction;
    let transferAmount = depositTransfer?.amount;
    if (isExtendedSource) {
        transferAmount = tryParseUnits(record.sourceAmount, swapBasicData.source_token.decimals, 'exact');
    } else if (!swapId && swapBasicData && transferAmount === undefined) {
        transferAmount = tryParseUnits(swapBasicData.requested_amount, swapBasicData.source_token.decimals, 'exact');
    }
    const isErc20 = source_network?.type === NetworkType.EVM && !!swapBasicData?.source_token.contract;
    // Approval and publication values are native currency. The API doesn't give us the token spend.
    const isTokenCall = isErc20 && action && (isApprovalAction(action) || action.step === 'publish' || transferAmount === 0n);
    const fundingAmount = isTokenCall ? undefined : transferAmount;

    const currentPresetSource = amountPresetSource(
        swapBasicData?.source_network.name, swapBasicData?.source_token.symbol,
        selectedSourceAccount?.id, selectedSourceAccount?.address,
    );
    const livePreset = !swapId && !amountPresetLocked && isAmountPreset(swapBasicData?.amountMode)
        && swapBasicData?.amountPresetSource === currentPresetSource;
    const sourceWallet = useSelectedSourceWallet(source_network || undefined);
    const checkPreliminaryGas = isErc20 && gaslessWorkflow === false
        && (action?.type === 'sign' || action?.type === 'send_calls');
    const estimateGas = active && !livePreset && (transferAmount !== undefined || checkPreliminaryGas);
    const { gasData: estimatedGas, isGasLoading } = useSWRGas(
        active ? selectedSourceAccount?.address : undefined,
        source_network,
        swapBasicData?.source_token,
        transferAmount,
        sourceWallet,
        { enabled: estimateGas, transaction: gasTransaction, estimateWithoutAmount: checkPreliminaryGas },
    );

    const gasData = estimateGas ? estimatedGas : livePreset ? swapBasicData?.amountPresetGas : undefined;

    const lifecycleContext = useMemo(
        () => swapBasicData ? lifecycleContextFromSwap(swapBasicData, swapDetails) : undefined,
        [
            swapBasicData?.destination_address,
            swapBasicData?.destination_network?.name,
            swapBasicData?.destination_token?.symbol,
            swapBasicData?.requested_amount,
            swapBasicData?.source_network?.name,
            swapBasicData?.source_token?.symbol,
            swapBasicData?.use_deposit_address,
            swapDetails?.id,
            swapDetails?.source_address,
        ],
    )

    // The swap id and source address arrive after creation; they enrich the report but never repeat it.
    useLifecycleObservation(active && swapBasicData && !swapBasicData.use_deposit_address ? AWAITING_WALLET_ACTION : undefined, lifecycleContext)

    const quoteArgs = active ? transformSwapDataToQuoteArgs(swapBasicData, !!refuel) : undefined;
    // Only wallet withdrawals need limits for gas warnings.
    const { minAllowedAmount, maxAllowedAmount } = useQuoteData(quoteArgs, {
        skipLimits: isDepositAddressSwap(swapBasicData),
    });
    const adjustedAmount = (() => {
        if (!swapBasicData || walletBalanceAmount === undefined || !selectedSourceAccount?.address || fundingAmount === undefined
            || minAllowedAmount === undefined || maxAllowedAmount === undefined) return undefined;
        const maxAmount = resolveMaxAllowedAmount({
            walletBalance, gasAmount: gasData?.maxFee ?? gasData?.requiredFee ?? gasData?.gas, gasReserve: gasData?.reserve,
            fromCurrency: swapBasicData.source_token, native_currency: gasData?.token ?? source_network?.token,
            limitsMaxAmount: maxAllowedAmount, depositMethod: 'wallet',
        });
        // Only offer a reduction that can satisfy the route.
        return maxAmount && maxAmount >= minAllowedAmount && maxAmount < fundingAmount
            ? formatUnits(maxAmount, swapBasicData.source_token.decimals) : undefined;
    })();
    // API swap networks are display metadata, not complete form routes. Restart
    // with configured routes so balance readers retain token lists and RPC data.
    const formSource = sourceRoutes?.find(route => route.name === swapBasicData?.source_network.name);
    const formDestination = destinationRoutes?.find(route => route.name === swapBasicData?.destination_network.name);
    const formSourceToken = formSource?.tokens.find(token => token.symbol === swapBasicData?.source_token.symbol);
    const formDestinationToken = formDestination?.tokens.find(token => token.symbol === swapBasicData?.destination_token.symbol);
    const showAdjustAmount = !!adjustFormAmount && adjustedAmount !== undefined && canAdjustAmount()
        && !!formSourceToken && !!formDestinationToken;

    const handleEditAmount = useCallback(() => {
        // Execution can start between rendering the action and clicking it.
        if (!adjustFormAmount || !canAdjustAmount() || adjustedAmount === undefined || !swapBasicData
            || !formSource || !formDestination || !formSourceToken || !formDestinationToken) {
            return;
        }
        widgetTelemetry.recordAmountInput('max');
        const maxFields = { amountMode: 'max' as const,
            amountPresetSource: amountPresetSource(swapBasicData.source_network.name, swapBasicData.source_token.symbol, selectedSourceAccount?.id, selectedSourceAccount?.address),
            amountPresetPending: true, amountPresetError: undefined };
        const updates: SwapFormValues = {
            ...maxFields,
            amount: adjustedAmount,
            from: formSource,
            to: formDestination,
            fromAsset: formSourceToken,
            toAsset: formDestinationToken,
            destination_address: swapBasicData.destination_address,
            refuel: !!refuel,
            depositMethod: swapBasicData.use_deposit_address
                ? 'deposit_address'
                : 'wallet',
        };
        startFreshSwapAttempt();
        adjustFormAmount(updates);
    }, [
        adjustedAmount,
        swapBasicData,
        refuel,
        adjustFormAmount, canAdjustAmount, selectedSourceAccount,
        startFreshSwapAttempt, formSource, formDestination, formSourceToken, formDestinationToken,
    ]);

    let warning: JSX.Element | null = null;
    let actionKey = 'transfer';
    let blocked = false;

    // A balance notification reaches this view before the controller's effect
    // publishes the new pending state. Compare the calculation's balance too,
    // so that first commit cannot flash a warning against the previous amount.
    // Settled failures and frozen/manual amounts still show genuine warnings.
    const presetIsSyncing = !swapId && !amountPresetLocked && isAmountPreset(swapBasicData?.amountMode)
        && (swapBasicData?.amountPresetPending || !Object.is(swapBasicData?.amountPresetBalance, walletBalanceAmount));
    // A submitted swap only needs a read-only status check. Its original balance
    // may already be spent, so funding warnings must not replace recovery controls.
    const showInsufficientBalanceWarning = !hasSubmittedTransfer && !presetIsSyncing &&
        swapBasicData?.use_deposit_address === false &&
        fundingAmount !== undefined && walletBalanceAmount !== undefined &&
        walletBalanceAmount < fundingAmount;

    const { outOfGas, nativeGasShortage } = resolveGasWarning({
        network: source_network,
        token: swapBasicData?.source_token,
        amount: fundingAmount,
        balances,
        minAllowedAmount,
        maxAllowedAmount,
        hasTransaction: !!gasTransaction,
        gasData,
    });
    // A preset recalculation clears its gas snapshot; keep the last shortage until it settles.
    const lastGasShortage = useRef(nativeGasShortage);
    if (nativeGasShortage || !presetIsSyncing) lastGasShortage.current = nativeGasShortage;
    const shownGasShortage = lastGasShortage.current;

    if (
        swapBasicData?.use_deposit_address === false &&
        showInsufficientBalanceWarning
    ) {
        const balanceAmount =
            walletBalanceAmount !== undefined
                ? displayUnits(
                      walletBalanceAmount,
                      swapBasicData.source_token.decimals,
                      swapBasicData.source_token.precision,
                  )
                : undefined;
        const showSpinner = isLoading;
        actionKey = 'insufficient';
        blocked = true;
        warning = (
            <TransferBlock reasonCode="insufficient_balance" path="Withdraw" context={{
                ...lifecycleContext,
                sourceWalletAddress: selectedSourceAccount?.address,
                walletBalance: walletBalance?.amount === undefined ? undefined : baseUnitsToNumber(walletBalance.amount, walletBalance.decimals),
                walletBalanceNetwork: walletBalance?.network,
                walletBalanceToken: walletBalance?.token,
                walletBalanceTimestamp: walletBalance?.request_time,
            }}>
                <BalanceWarningView
                    amount={balanceAmount}
                    requiredAmount={formatUnits(fundingAmount, swapBasicData.source_token.decimals)}
                    network={swapBasicData.source_network.display_name}
                    asset={swapBasicData?.source_token?.asset}
                    refreshing={showSpinner}
                    refreshButton={
                        <>
                            <RefreshBalanceButton onRefresh={mutate} isLoading={isLoading} />
                            {showAdjustAmount && <AdjustAmountButton onEditAmount={handleEditAmount} isLoading={quoteIsLoading} />}
                        </>
                    }
                />
            </TransferBlock>
        );
    } else if (!hasSubmittedTransfer && !isGaslessExecution && swapBasicData?.use_deposit_address === false && shownGasShortage) {
        // Keep execution mounted: a refreshed estimate or balance must not
        // interrupt an in-flight wallet request. Sending rechecks pending funds.
        const { requiredFee, availableBalance, symbol } = shownGasShortage;
        const decimals = source_network?.token?.decimals ?? 18;
        const precision = source_network?.token?.precision ?? 6;
        warning = <GasWarningView
            message={`Required maximum gas fee: ${displayUnits(requiredFee, decimals, precision, 'up')} ${symbol}. Available native balance: ${displayUnits(availableBalance, decimals, precision)} ${symbol}. Add ${symbol} to your source account; reducing the token amount will not fund gas.`}
            adjustButton={<RefreshBalanceButton onRefresh={mutate} isLoading={isLoading} />}
        />;
    } else if (!hasSubmittedTransfer && swapBasicData?.use_deposit_address === false && outOfGas && !presetIsSyncing) {
        // A changing gas warning must preserve the active wallet execution.
        actionKey = 'transfer';
        warning = <GasWarningView adjustButton={showAdjustAmount && <AdjustAmountButton compact onEditAmount={handleEditAmount} isLoading={quoteIsLoading} />} />;
    }
    return {
        warning, actionKey, blocked,
        gasEstimate: {
            gasData,
            isGasLoading: livePreset ? !!swapBasicData?.amountPresetPending : estimateGas && isGasLoading,
            isPreliminary: !gasTransaction,
            isGasless: swapId ? isGaslessExecution : undefined,
        },
    };
}

const Withdraw: FC<{
    type: 'widget' | 'contained';
    onWalletWithdrawalSuccess?: () => void;
    onCancelWithdrawal?: () => void;
    onAdjustAmount?: (updates: SwapFormValues) => void;
}> = ({ type, onWalletWithdrawalSuccess, onCancelWithdrawal, onAdjustAmount }) => {
    const { swapBasicData, swapDetails, refuel } = useSwapDataState();
    const { warning, actionKey, blocked } = useWithdrawBalance(true, onAdjustAmount);
    if (!swapBasicData) return null;
    return <Widget.Footer sticky={type === 'widget'}>
        <WalletActionTransition actionKey={actionKey}>
            {blocked ? warning : <WalletTransferButton swapBasicData={swapBasicData} swapId={swapDetails?.id} refuel={!!refuel} warning={warning} showProgress={false} onWalletWithdrawalSuccess={onWalletWithdrawalSuccess} onCancelWithdrawal={onCancelWithdrawal} />}
        </WalletActionTransition>
    </Widget.Footer>;
};
export default Withdraw;
