import type { DepositAction } from '@/lib/apiClients/layerSwapApiClient';
import type { Token } from '@layerswap/widget-types';
import type { ReactNode } from 'react';
import { truncateDecimals } from '@layerswap/utils';
import {
    getAtomicApprovalCopy,
    getDepositActionDescription,
    getDepositActionLabel,
    getCurrentDepositActionIndex,
    hasAtomicApprovalPlan,
    isApprovalAction,
} from '@/helpers/depositActions';
import { ProgressStatus, type StatusStep } from '../Processing/types';
import { ProgressPanelView, type ProgressPanelData } from './ProgressPanelView';
import type { SwapStepTransactions } from '@/stores/swapTransactionStore';
import type { ResolvedSwapFlow } from '@/components/utils/resolveSwapFlow';

export type DepositWorkflowData = {
    actions?: DepositAction[];
    stepTransactions?: SwapStepTransactions;
    flow: Pick<ResolvedSwapFlow, 'kind' | 'swapCopy' | 'processingTitle'>;
    loading?: boolean;
    error?: boolean;
    errorDescription?: StatusStep['description'];
    actionStateText?: string;
    destinationToken?: Token;
    receiveAmount?: number;
    showDeliveryStep?: boolean;
    readOnly?: boolean;
    processing?: {
        title?: string;
        inputStatus: ProgressStatus;
        outputStatus: ProgressStatus;
        inputDescription?: StatusStep['description'];
        outputDescription?: StatusStep['description'];
        elapsedTime?: ReactNode;
        inputExplorerUrl?: string;
        outputExplorerUrl?: string;
    };
    completed?: {
        completionTime: string | null;
        explorerUrl?: string;
    };
};

export function DepositWorkflowView(props: DepositWorkflowData) {
    return <ProgressPanelView data={getDepositWorkflowProgress(props)} />;
}

export function getDepositWorkflowProgress({
    actions,
    stepTransactions,
    flow,
    loading,
    error,
    errorDescription,
    actionStateText,
    destinationToken,
    receiveAmount,
    showDeliveryStep,
    processing,
    completed,
    readOnly,
}: DepositWorkflowData): ProgressPanelData | null {
    // Approval placeholders alone cannot distinguish sequential and atomic execution.
    const hasAtomicApproval =
        !!actions?.some((action) => action.step === 'approve') &&
        !!actions?.some((action) => action.step === 'publish') &&
        (flow.kind === 'atomic-batch' || hasAtomicApprovalPlan(actions ?? []));
    const workflowActions =
        actions?.filter(
            (action) =>
                !!action.step &&
                (!hasAtomicApproval || action.step !== 'approve'),
        ) ?? [];
    for (const step of ['approve', 'approve_permit2']) {
        const publicationReady = step === 'approve'
            && workflowActions.some(action => action.step === 'publish' && action.status === 'action_required');
        if ((processing || completed || publicationReady) && stepTransactions?.[step]
            && !hasAtomicApproval && !workflowActions.some(action => action.step === step)) {
            workflowActions.unshift({ step, status: 'completed' });
        }
    }
    const hasDeliveryStep =
        !!destinationToken &&
        workflowActions.some(
            (action) =>
                action.step === 'publish' ||
                (showDeliveryStep && action.step === 'deposit'),
        );
    // Between signing and publication the backend is preparing a waiting step.
    // Keep that status attached to the step when there is no wallet prompt yet.
    const currentStepIndex = getCurrentDepositActionIndex(
        workflowActions,
        !!loading || !!error,
    );
    const currentStepHasError =
        !loading &&
        error &&
        workflowActions[currentStepIndex]?.status !== 'pending';
    const atomicApproval = hasAtomicApproval ? getAtomicApprovalCopy(flow.swapCopy) : undefined;
    const steps: StatusStep[] = workflowActions.map((action, index) => ({
        id: `action:${action.step}`,
        name:
            atomicApproval && action.step === 'publish'
                ? atomicApproval.label
                : getDepositActionLabel(action, flow.swapCopy),
        status:
            action.status === 'completed'
                ? ProgressStatus.Complete
                : action.status === 'failed' ||
                    (index === currentStepIndex && currentStepHasError)
                  ? ProgressStatus.Failed
                  : index === currentStepIndex
                    ? ProgressStatus.Current
                    : ProgressStatus.Upcoming,
        isLoading:
            index === currentStepIndex &&
            (!!loading || action.status === 'pending'),
        description:
            action.status === 'failed'
                ? action.detail || errorDescription
                : index === currentStepIndex
                  ? errorDescription ||
                    (loading || action.status === 'pending'
                        ? actionStateText
                        : undefined) ||
                    (atomicApproval && action.step === 'publish'
                        ? atomicApproval.description
                        : getDepositActionDescription(action, flow.swapCopy))
                  : undefined,
        explorerUrl:
            isApprovalAction(action) && (action.step !== 'approve'
                || action.status === 'completed' || action.status === 'pending')
                ? stepTransactions?.[action.step]?.explorerUrl
                : undefined,
        readOnly,
        index: index + 1,
    }));
    if (processing || completed) {
        workflowActions.forEach((action, index) => {
            steps[index] = {
                ...steps[index],
                status:
                    !completed && processing && action.step === 'publish'
                        ? processing.inputStatus
                        : ProgressStatus.Complete,
                isLoading:
                    !completed &&
                    action.step === 'publish' &&
                    processing?.inputStatus === ProgressStatus.Current,
                description:
                    !completed && action.step === 'publish'
                        ? processing?.inputDescription
                        : undefined,
                explorerUrl:
                    action.step === 'publish'
                        ? processing?.inputExplorerUrl
                        : steps[index].explorerUrl,
                readOnly,
            };
        });
    }
    if (hasDeliveryStep) {
        steps.push({
            id: 'output_transfer',
            name: `${completed ? 'Received' : 'Receive'} ${receiveAmount ? `${truncateDecimals(receiveAmount, destinationToken.precision ?? destinationToken.decimals)} ` : ''}${destinationToken.asset}`,
            status: completed
                ? ProgressStatus.Complete
                : (processing?.outputStatus ?? ProgressStatus.Upcoming),
            description: completed ? undefined : processing?.outputDescription,
            explorerUrl:
                completed?.explorerUrl || processing?.outputExplorerUrl,
            readOnly,
            index: steps.length + 1,
        });
    }
    if (
        steps.length <= 1 &&
        !completed &&
        !steps.some((step) => step.explorerUrl)
    )
        return null;
    const currentStep = steps.find(
        (step) =>
            step.status === ProgressStatus.Current ||
            step.status === ProgressStatus.Failed,
    );
    const progress = completed
        ? 100
        : (steps.filter((step) => step.status === ProgressStatus.Complete)
              .length /
              steps.length) *
          100;
    const subject = { swap: 'Swap', transfer: 'Transfer', deposit: 'Deposit' }[flow.processingTitle];
    const title = completed
        ? 'Transfer complete'
        : (processing?.title ?? `${subject} in progress`);
    const description = completed
        ? completed.completionTime
        : processing?.elapsedTime;

    return {
        title,
        description,
        progress,
        completed: !!completed,
        label: completed
            ? `${subject} complete`
            : hasDeliveryStep
              ? `${subject} progress`
              : 'Wallet confirmation progress',
        announcement: completed
            ? 'Transfer complete.'
            : currentStep
              ? `Step ${currentStep.index} of ${steps.length}: ${currentStep.name}. ${typeof currentStep.description === 'string' ? currentStep.description : ''}`
              : 'Wallet confirmation steps complete.',
        steps,
    };
}
