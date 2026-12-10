import type { ReactNode } from 'react';
import { WalletHeaderIcon } from '@/components/Widget/WidgetNavigationView';
import {
    ConnectButtonView,
    WalletIconPresentation,
    WalletsIcons,
    type WalletsIconsProps,
} from '@layerswap/ui-kit/internal';
export function WalletsHeaderView({
    wallets = [],
    icons,
    connectButton,
    onManage,
}: {
    wallets?: WalletsIconsProps['wallets'];
    icons?: ReactNode;
    connectButton?: ReactNode;
    onManage?: () => void;
}) {
    if (!wallets.length)
        return (
            connectButton ?? (
                <ConnectButtonView>
                    <WalletHeaderIcon />
                </ConnectButtonView>
            )
        );
    return (
        <button
            type="button"
            onClick={onManage}
            className="p-1.5 max-sm:p-2 justify-self-start text-secondary-text hover:bg-secondary-500 max-sm:bg-secondary-500 hover:text-primary-text focus:outline-hidden inline-flex rounded-lg items-center active:animate-press-down"
        >
            {icons ?? (
                <WalletsIcons
                    wallets={wallets}
                    renderIcon={(props) => <WalletIconPresentation {...props} />}
                />
            )}
        </button>
    );
}
