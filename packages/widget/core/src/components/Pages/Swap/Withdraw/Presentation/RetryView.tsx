import { useTranslation } from "@layerswap/ui-kit/localization"
import SubmitButton from '@/components/Buttons/submitButton';

export function RetryView({
    canSwitchToStandard,
    onRetry,
    onSwitchToStandard,
}: {
    canSwitchToStandard?: boolean;
    onRetry?: () => void;
    onSwitchToStandard?: () => void;
}) {
    const t = useTranslation();
    return (
        <div className="flex flex-col gap-2">
            <SubmitButton
                isDisabled={false}
                isSubmitting={false}
                onClick={onRetry}
            >
                {t("Try again")}
            </SubmitButton>
            {canSwitchToStandard && (
                <SubmitButton
                    buttonStyle="secondary"
                    isDisabled={false}
                    isSubmitting={false}
                    onClick={onSwitchToStandard}
                >
                    {t("Switch to standard transfer")}
                </SubmitButton>
            )}
        </div>
    );
}
