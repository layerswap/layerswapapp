import { useTranslation, english, type Translator } from "@layerswap/ui-kit/localization"
import {
    SwapPhase,
    formatElapsedTime,
    type ResolvedSwapStatus,
} from '@/components/utils/resolveSwapPhase';
import { truncateDecimals } from '@layerswap/utils';
import { getExplorerUrl } from '@layerswap/utils';
import {
    TransactionType,
    type SwapBasicData,
    type SwapDetails,
    type DepositAction,
    type SwapQuote,
} from '@/lib/apiClients/layerSwapApiClient';
import { SwapFailReasons } from '@/Models/RangeError';
import { SwapStatus, type Refuel } from '@layerswap/widget-types';
import { CircleCheck, Undo2 } from 'lucide-react';
import { type ReactNode } from 'react';
import { ProgressPanelView, type ProgressPanelData } from './ProgressPanelView';
import { getWalletProgress, type WalletProgressData } from './walletProgress';
import {
    ProgressStates,
    ProgressStatus,
    StatusStep,
} from '../Processing/types';
import { getDepositWorkflowProgress } from './DepositWorkflowView';
import { shortenString } from '@layerswap/utils';
import type { SwapStepTransactions } from '@/stores/swapTransactionStore';
import { getDepositActionLabel } from '@/helpers/depositActions';
import {
    resolveSwapFlow,
    type ResolvedSwapFlow,
} from '@/components/utils/resolveSwapFlow';

export function ProcessingView({
    available = true,
    ...props
}: Parameters<typeof getProcessingProgress>[0] & { available?: boolean }) {
    const t = useTranslation()
    return (
        <ProgressPanelView
            data={available ? getProcessingProgress(props, t) : null}
            animateOnMount={props.animateOnMount}
        />
    );
}

export function getProcessingProgress({
    flow: resolvedFlow,
    swapBasicData,
    swapDetails,
    refuel,
    resolved,
    transactionHash,
    inputConfirmations,
    inputMaxConfirmations,
    inputFailureMessage,
    isDepositFlow = false,
    elapsedTime,
    failedPanel,
    onGetHelp,
    readOnly,
    depositActions,
    stepTransactions,
    quote,
    walletProgress,
}: {
    flow?: ResolvedSwapFlow;
    swapBasicData: SwapBasicData;
    swapDetails: SwapDetails;
    refuel?: Refuel;
    resolved: ResolvedSwapStatus;
    transactionHash?: string;
    inputConfirmations?: number;
    inputMaxConfirmations?: number;
    inputFailureMessage?: string;
    isDepositFlow?: boolean;
    elapsedTime: ReactNode;
    failedPanel: ReactNode;
    onGetHelp?: () => void;
    readOnly?: boolean;
    depositActions?: DepositAction[];
    stepTransactions?: SwapStepTransactions;
    quote?: SwapQuote;
    walletProgress?: WalletProgressData;
    animateOnMount?: boolean;
}, t: Translator = english) {
    const { source_network, destination_network, destination_token } =
        swapBasicData;
    const { fail_reason } = swapDetails;
    const input_tx_explorer = source_network.transaction_explorer_template;
    const output_tx_explorer =
        destination_network.transaction_explorer_template;
    const swapOutputTransaction = swapDetails.transactions?.find(
        (t) => t.type === TransactionType.Output,
    );
    const flow =
        resolvedFlow ??
        resolveSwapFlow({
            swapData: swapBasicData,
            depositActions,
            stepTransactions,
            quote,
            resolved,
            isDepositFlow,
            hasRefuel: !!refuel,
            transactionHash,
            outputTransactionHash: swapOutputTransaction?.transaction_hash,
        });
    const swapRefuelTransaction = swapDetails.transactions?.find(
        (t) => t.type === TransactionType.Refuel,
    );
    const swapRefundTransaction = swapDetails.transactions?.find(
        (t) => t.type === TransactionType.Refund,
    );
    const { sharesExecutionTransaction } = flow;
    const inputExplorerUrl = sharesExecutionTransaction
        ? undefined
        : getExplorerUrl(input_tx_explorer, transactionHash);
    const showReceiveTransaction =
        resolved.stepStatuses.output_transfer === ProgressStatus.Current ||
        resolved.stepStatuses.output_transfer === ProgressStatus.Delayed ||
        resolved.stepStatuses.output_transfer === ProgressStatus.Complete;
    const outputExplorerUrl = showReceiveTransaction
        ? getExplorerUrl(
              output_tx_explorer ||
                  (sharesExecutionTransaction ? input_tx_explorer : undefined),
              swapOutputTransaction?.transaction_hash ||
                  (sharesExecutionTransaction ? transactionHash : undefined),
          )
        : undefined;
    const refuelExplorerUrl = getExplorerUrl(
        output_tx_explorer,
        swapRefuelTransaction?.transaction_hash,
    );
    const refundExplorerUrl = getExplorerUrl(
        input_tx_explorer,
        swapRefundTransaction?.transaction_hash,
    );
    const {
        stepStatuses,
        generalStatus,
        phase,
        hidesSteps,
        showsFailedPanel,
        showsEstimatedTime,
    } = resolved;
    const truncatedRefuelAmount =
        refuel && truncateDecimals(refuel.amount, refuel.token?.precision);

    const progressStates: ProgressStates = {
        input_transfer: {
            upcoming: {
                name: t("Waiting for your transfer"),
                description: null,
            },
            current: {
                name: isDepositFlow
                    ? t("Processing your transfer")
                    : t("Processing your deposit"),
                description:
                    inputConfirmations != null &&
                    inputMaxConfirmations != null &&
                    inputConfirmations > 0 ? (
                        <span>
                            {t("Confirmations")}{' '}
                            <span className="text-primary-text">
                                {Math.min(
                                    inputConfirmations,
                                    inputMaxConfirmations,
                                )}
                                /{inputMaxConfirmations}
                            </span>
                        </span>
                    ) : null,
            },
            complete: {
                name: isDepositFlow
                    ? t("Transfer confirmed")
                    : t("Deposit confirmed"),
                description: isDepositFlow ? t("We've received your transfer.") : t("We've received your deposit."),
            },
            failed: {
                name: t("The transfer failed"),
                description: inputFailureMessage ? t(inputFailureMessage) : (
                    <div className="flex space-x-1">
                        <div className="space-x-1 text-primary-text">
                            {fail_reason ==
                            SwapFailReasons.RECEIVED_MORE_THAN_VALID_RANGE ? (
                                t("Your deposit is higher than the max limit. We'll review and approve your transaction in up to 2 hours.")
                            ) : fail_reason ==
                              SwapFailReasons.RECEIVED_LESS_THAN_VALID_RANGE ? (
                                t("Your deposit is lower than the minimum required amount. Unfortunately, we can't process the transaction. Please contact support to check if you're eligible for a refund.")
                            ) : (
                                <div>
                                    <span className="text-secondary-text">
                                        {t("Something went wrong while processing the transfer.")}
                                    </span>{' '}
                                    <span
                                        className="underline hover:cursor-pointer text-secondary-text"
                                        onClick={() => onGetHelp?.()}
                                    >
                                        {' '}
                                        {t("please contact our support.")}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                ),
            },
            delayed: {
                name: t("This transfer is being delayed by Coinbase"),
                description: null,
            },
        },
        output_transfer: {
            upcoming: {
                name: isDepositFlow
                    ? t("Completing your deposit")
                    : t("Sending {asset} to your address", { asset: destination_token.asset }),
                description: null,
            },
            current: {
                name: isDepositFlow
                    ? t("Completing your deposit")
                    : t("Sending {asset} to your address", { asset: destination_token.asset }),
                description: null,
            },
            complete: {
                name: `${swapOutputTransaction?.amount && truncateDecimals(swapOutputTransaction?.amount, destination_token.precision ?? destination_token.decimals)} ${destination_token.asset} ${isDepositFlow ? t("deposited") : t("was sent to your address")}`,
                description: null,
            },
            failed: {
                name:
                    swapDetails.status === SwapStatus.PendingRefund ||
                    swapDetails.status === SwapStatus.Refunded
                        ? t("Processing Failed")
                        : fail_reason ==
                            SwapFailReasons.RECEIVED_MORE_THAN_VALID_RANGE
                          ? t("The transfer is on hold")
                          : t("The transfer has failed"),
                description: (
                    <div className="flex space-x-1">
                        <div className="space-x-1 text-secondary-text">
                            {swapDetails.status === SwapStatus.Refunded ? (
                                t("We couldn’t complete the transfer. The funds have been returned.")
                            ) : swapDetails.status === SwapStatus.PendingRefund ? (
                                t("There was an issue completing the transfer. We're refunding your deposit.")
                            ) : fail_reason ==
                              SwapFailReasons.RECEIVED_MORE_THAN_VALID_RANGE ? (
                                t("Your deposit is higher than the max limit. We'll review and approve your transaction in up to 2 hours.")
                            ) : fail_reason ==
                              SwapFailReasons.RECEIVED_LESS_THAN_VALID_RANGE ? (
                                t("Your deposit is lower than the minimum required amount. Unfortunately, we can't process the transaction. Please contact support to check if you're eligible for a refund.")
                            ) : (
                                <div>
                                    <span className="text-secondary-text">
                                        {t("Something went wrong while processing the transfer.")}
                                    </span>{' '}
                                    <span
                                        className="underline hover:cursor-pointer text-secondary-text"
                                        onClick={() => onGetHelp?.()}
                                    >
                                        {' '}
                                        {t("please contact our support.")}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>
                ),
            },
            delayed: {
                name: t("This swap is being delayed by Coinbase"),
                description: null,
            },
        },
        refuel: {
            upcoming: {
                name: t("Sending {asset} to your address", { asset: refuel?.token?.asset }),
                description: null,
            },
            current: {
                name: t("Sending {asset} to your address", { asset: refuel?.token?.asset }),
                description: null,
            },
            complete: {
                name: t("{amount} {asset} was sent to your address", { amount: truncatedRefuelAmount, asset: refuel?.token?.asset }),
                description: null,
            },
            delayed: {
                name: t("This transfer is delayed"),
                description: null,
            },
        },
        refund: {
            upcoming: {
                name: t("Refund Pending"),
                description: null,
            },
            current: {
                name: t("Refund Pending"),
                description: (
                    <div className="text-secondary-text">
                        {t("Your refund is being processed.")}
                    </div>
                ),
            },
            complete: {
                name: t("Refund sent"),
                description:
                    t("Funds were sent to the refund address."),
            },
            failed: {
                name: t("Refund Failed"),
                description: (
                    <div className="space-x-1 text-secondary-text">
                        <span>
                            {t("Something went wrong while processing the refund.")}
                        </span>{' '}
                        <span
                            className="underline hover:cursor-pointer text-secondary-text"
                            onClick={() => onGetHelp?.()}
                        >
                            {' '}
                            {t("please contact our support.")}
                        </span>
                    </div>
                ),
            },
        },
    };

    const allSteps: StatusStep[] = [
        {
            id: 'input_transfer',
            name: progressStates.input_transfer?.[stepStatuses.input_transfer]
                ?.name,
            status: stepStatuses.input_transfer,
            description:
                progressStates.input_transfer?.[stepStatuses.input_transfer]
                    ?.description,
            explorerUrl: inputExplorerUrl,
            readOnly,
            index: 1,
        },
        {
            id: 'output_transfer',
            name: progressStates.output_transfer?.[stepStatuses.output_transfer]
                ?.name,
            status: stepStatuses.output_transfer,
            description:
                progressStates.output_transfer?.[stepStatuses.output_transfer]
                    ?.description,
            explorerUrl: outputExplorerUrl,
            readOnly,
            index: 2,
        },
        {
            id: 'refuel',
            name: progressStates.refuel?.[stepStatuses.refuel]?.name,
            status: stepStatuses.refuel,
            description:
                progressStates.refuel?.[stepStatuses.refuel]?.description,
            explorerUrl: refuelExplorerUrl,
            readOnly,
            index: 3,
        },
        {
            id: 'refund',
            name: progressStates.refund?.[stepStatuses.refund]?.name,
            status: stepStatuses.refund,
            description:
                progressStates.refund?.[stepStatuses.refund]?.description,
            explorerUrl: refundExplorerUrl,
            readOnly,
            index: 4,
        },
    ];
    const approvalStep = stepTransactions?.approve ? 'approve' : 'approve_permit2';
    const approval = stepTransactions?.[approvalStep];
    if (approval) {
        const approvalAction = depositActions?.find(
            (action) => action.step === approvalStep,
        );
        allSteps.unshift({
            id: `action:${approvalStep}`,
            name: t(getDepositActionLabel({ step: approvalStep })),
            status:
                approvalAction?.status === 'failed'
                    ? ProgressStatus.Failed
                    : approvalAction?.status === 'completed' || transactionHash
                      ? ProgressStatus.Complete
                      : ProgressStatus.Current,
            explorerUrl: approval.explorerUrl,
            readOnly,
            index: 0,
        });
    }
    const currentSteps = allSteps.filter(
        (step) => step.status && step.status !== ProgressStatus.Removed,
    );
    const completedSteps = currentSteps.filter(
        (step) => step.status === ProgressStatus.Complete,
    ).length;
    const stepsProgressPercentage = currentSteps.length
        ? (completedSteps / currentSteps.length) * 100
        : 0;

    const isTokenSwap = flow.processingTitle === 'swap';
    const displayedElapsedTime = isTokenSwap ? null : elapsedTime;
    const statusTitle =
        isTokenSwap && showsEstimatedTime
            ? t("Swap in progress")
            : t(generalStatus.title);
    let statusDescription = generalStatus.subTitle && t(generalStatus.subTitle);
    if (phase === SwapPhase.Completed) {
        const inputTransaction = swapDetails.transactions?.find(tx => tx.type === TransactionType.Input);
        statusDescription = isTokenSwap ? null : formatElapsedTime(inputTransaction, swapOutputTransaction, t);
    }
    // Only a wallet-published swap has a publish step to carry into processing.
    // Sign-only gasless swaps and receipts without action history keep the
    // transaction timeline for the whole processing/completion lifecycle.
    const showUnifiedProgress = flow.processingProgress === 'workflow';

    let progress: ProgressPanelData | null;
    if (phase === SwapPhase.AwaitingUserDeposit) {
        progress = getWalletProgress({
            quote,
            depositActions,
            stepTransactions,
            readOnly,
            ...walletProgress,
            flow,
        }, t);
    } else if (showUnifiedProgress) {
        progress = getDepositWorkflowProgress({
            executionKind: flow.kind === 'atomic-batch' ? 'atomic-batch' : undefined,
            actions: depositActions,
            stepTransactions,
            readOnly,
            destinationToken: destination_token,
            receiveAmount:
                phase === SwapPhase.Completed
                    ? swapOutputTransaction?.amount
                    : quote?.receive_amount,
            completed:
                phase === SwapPhase.Completed
                    ? {
                          completionTime: statusDescription,
                          explorerUrl: outputExplorerUrl,
                      }
                    : undefined,
            processing: {
                title: statusTitle,
                inputExplorerUrl,
                outputExplorerUrl,
                inputStatus: stepStatuses.input_transfer,
                outputStatus: stepStatuses.output_transfer,
                elapsedTime: displayedElapsedTime,
                inputDescription:
                    stepStatuses.input_transfer === ProgressStatus.Current ? (
                        <p>{t("Confirming transaction")}</p>
                    ) : undefined,
                outputDescription:
                    stepStatuses.output_transfer === ProgressStatus.Current
                        ? t("Sending to {address}", { address: shortenString(swapBasicData.destination_address) })
                        : undefined,
            },
        }, t);
    } else {
        progress = {
            title: statusTitle,
            description: showsEstimatedTime
                ? displayedElapsedTime
                : statusDescription,
            progress: stepsProgressPercentage,
            completed: phase === SwapPhase.Completed,
            icon:
                phase === SwapPhase.PendingRefund ? (
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20">
                        <Undo2
                            className="h-5 w-5 text-primary"
                            aria-hidden="true"
                        />
                    </span>
                ) : phase === SwapPhase.Refunded ? (
                    <CircleCheck
                        className="h-8 w-8 text-primary"
                        strokeWidth={2}
                        aria-hidden="true"
                    />
                ) : undefined,
            steps: hidesSteps ? [] : currentSteps,
            details: showsFailedPanel ? failedPanel : undefined,
        };
    }

    return progress;
}
