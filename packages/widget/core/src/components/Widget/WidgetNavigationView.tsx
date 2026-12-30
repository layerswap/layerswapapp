import { useTranslation } from "@layerswap/ui-kit/localization"
import { ArrowLeft, MenuIcon } from 'lucide-react';
import { IconButton, WalletIcon } from '@layerswap/ui-kit/internal';

export function WidgetBackButton({ onClick }: { onClick?: () => void }) {
    const t = useTranslation();
    return (
        <IconButton
            onClick={onClick}
            aria-label={t("Go back")}
            icon={<ArrowLeft strokeWidth={2} />}
        />
    );
}

export function WidgetMenuButton({ onClick }: { onClick?: () => void }) {
    const t = useTranslation();
    return (
        <IconButton
            aria-label={t("Menu")}
            onClick={onClick}
            icon={<MenuIcon strokeWidth={2} />}
        />
    );
}

export function WalletHeaderIcon() {
    return (
        <span className="flex items-center rounded-lg p-1.5 max-sm:p-2 active:animate-press-down text-secondary-text hover:bg-secondary-500 max-sm:bg-secondary-500 hover:text-primary-text focus:outline-hidden">
            <WalletIcon className="h-6 w-6 mx-0.5" strokeWidth="2" />
        </span>
    );
}
