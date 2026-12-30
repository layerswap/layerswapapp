import { useTranslation } from "@layerswap/ui-kit/localization"
import type { ReactNode } from 'react';
import { RouteOff } from 'lucide-react';
import { ErrorDisplay } from '../../Form/SecondaryComponents/validationError/ErrorDisplay';
import { ICON_CLASSES_WARNING } from '../../Form/SecondaryComponents/validationError/constants';
export function QuoteAvailabilityView({
    error,
    errorMessage,
    available,
    children,
}: {
    error?: boolean;
    errorMessage?: string;
    available: boolean;
    children?: ReactNode;
}) {
    const t = useTranslation();
    if (error)
        return (
            <ErrorDisplay
                icon={<RouteOff className={ICON_CLASSES_WARNING} />}
                title={errorMessage || t("Unable to retrieve quote")}
                message={errorMessage ? undefined : t("Unable to retrieve quote")}
            />
        );
    if (!available)
        return (
            <div
                aria-label={t("Loading quote")}
                className="h-[150px] w-full rounded-xl bg-secondary-500 animate-pulse"
            />
        );
    return <>{children}</>;
}
