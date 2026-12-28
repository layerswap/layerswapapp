import { ArrowLeft, MenuIcon } from 'lucide-react';
import { IconButton, WalletIcon } from '@layerswap/ui-kit/internal';

export function WidgetBackButton({ onClick }: { onClick?: () => void }) {
    return (
        <IconButton
            onClick={onClick}
            aria-label="Go back"
            icon={<ArrowLeft strokeWidth={2} />}
        />
    );
}

export function WidgetMenuButton({ onClick }: { onClick?: () => void }) {
    return (
        <IconButton
            aria-label="Menu"
            onClick={onClick}
            icon={<MenuIcon strokeWidth={2} />}
        />
    );
}

export function WalletHeaderIcon() {
    return (
        <div className="p-1.5 max-sm:p-2 active:animate-press-down justify-self-start text-secondary-text hover:bg-secondary-500 max-sm:bg-secondary-500 hover:text-primary-text focus:outline-hidden inline-flex rounded-lg items-center">
            <WalletIcon className="h-6 w-6 mx-0.5" strokeWidth="2" />
        </div>
    );
}
