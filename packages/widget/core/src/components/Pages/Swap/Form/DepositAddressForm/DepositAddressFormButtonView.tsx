import { useTranslation } from "@layerswap/ui-kit/localization"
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
};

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
}) => {
    const t = useTranslation();
    if (isCompleted) {
        return (
            <SubmitButton type="button" onClick={onDepositMore}>
                {t("Deposit more")}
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
                {t("Retry")}
            </SubmitButton>
        );
    }

    if (showDepositInfo && depositAddress) {
        return (
            <SubmitButton type="button" onClick={onCopy}>
                {copied ? t("Copied!") : t("Copy deposit address")}
            </SubmitButton>
        );
    }

    const label =
        error ||
        (waitingForAddress
            ? t("Enter destination address")
            : t("Generating deposit address"));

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
