import { useTranslation } from "@layerswap/ui-kit/localization"
import SubmitButton from '@/components/Buttons/submitButton';
export function ManualDepositButtonView({
    copied = false,
    loading = false,
    onCopy,
}: {
    copied?: boolean;
    loading?: boolean;
    onCopy?: () => void;
}) {
    const t = useTranslation();
    return (
        <SubmitButton type="button" onClick={onCopy} isSubmitting={loading}>
            {loading ? t("Preparing deposit address…") : copied ? t("Copied!") : t("Copy deposit address")}
        </SubmitButton>
    );
}
