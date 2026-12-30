import { useTranslation } from "@layerswap/ui-kit/localization"
import FailIcon from '@/components/Icons/FailIcon';
import { DEPOSIT_ADDRESS_ERROR_TITLE } from '@/lib/depositAddressError';
import { ErrorDisplay } from '../SecondaryComponents/validationError/ErrorDisplay';
import SubmitButton from '@/components/Buttons/submitButton';

export function DepositAddressErrorView({ message }: { message: string }) {
    const t = useTranslation();
    return <div role="alert">
        <ErrorDisplay icon={<FailIcon width={20} height={20} />}
            title={t(DEPOSIT_ADDRESS_ERROR_TITLE)} message={t(message)} />
    </div>;
}

export function DepositAddressRecoveryView({ message, isRetrying, onRetry }: {
    message: string;
    isRetrying: boolean;
    onRetry: () => void;
}) {
    const t = useTranslation();
    return <div className="flex flex-col gap-2 w-full">
        <DepositAddressErrorView message={message} />
        <SubmitButton
            type="button"
            buttonStyle="secondary"
            onClick={onRetry}
            isSubmitting={isRetrying}
        >
            {t("Retry")}
        </SubmitButton>
    </div>;
}
