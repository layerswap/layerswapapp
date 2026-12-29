import { FC } from 'react';
import SubmitButton from '@/components/Buttons/submitButton';

export type DepositAddressFormButtonViewProps = {
    waitingForAddress?: boolean;
    copied?: boolean;
    onCopy?: () => void;
    isValid: boolean;
    error?: string;
    isSubmitting: boolean;
    showDepositInfo: boolean;
    depositAddress: string | undefined;
    isProcessing: boolean;
    isCompleted: boolean;
    hasDepositError?: boolean;
    onRetry?: () => void;
    onDepositMore?: () => void;
    labels?: typeof DEPOSIT_LABELS;
};

const DEPOSIT_LABELS = { copy: 'Copy deposit address', generating: 'Generating deposit address', more: 'Deposit more' };

export const DepositAddressFormButtonView: FC<
    DepositAddressFormButtonViewProps
> = ({
    waitingForAddress,
    copied,
    onCopy,
    isValid,
    error,
    isSubmitting,
    showDepositInfo,
    depositAddress,
    isProcessing,
    isCompleted,
    hasDepositError,
    onDepositMore,
    onRetry,
    labels = DEPOSIT_LABELS,
}) => {
    if (isCompleted) {
        return (
            <SubmitButton type="button" onClick={onDepositMore}>
                {labels.more}
            </SubmitButton>
        );
    }

    if (isProcessing) {
        return null;
    }

    if (hasDepositError) {
        return (
            <SubmitButton
                type="button"
                buttonStyle="secondary"
                onClick={onRetry}
                isDisabled={!isValid}
                isSubmitting={isSubmitting}
            >
                Retry
            </SubmitButton>
        );
    }

    if (showDepositInfo && depositAddress) {
        return (
            <SubmitButton type="button" onClick={onCopy}>
                {copied ? 'Copied!' : labels.copy}
            </SubmitButton>
        );
    }

    const label =
        error ||
        (waitingForAddress
            ? 'Enter destination address'
            : labels.generating);

    return (
        <SubmitButton
            type="button"
            isDisabled
            isSubmitting={
                !waitingForAddress && isValid && !error && isSubmitting
            }
        >
            {label}
        </SubmitButton>
    );
};
