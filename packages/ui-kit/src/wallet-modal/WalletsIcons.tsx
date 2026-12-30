'use client'
import { useTranslation } from "../lib/localization"
import { type Wallet } from '@layerswap/widget-types';
import type { ReactNode } from 'react';
import WalletIconView from "./WalletIconView"
import type { WalletIconPresentationProps } from './WalletIconPresentation';

export type WalletsIconsProps = {
    wallets: {
        id: string;
        displayName?: string;
        icon?: string;
        address?: string;
    }[]
    /** Defaults to `WalletIconView`, which reads saved address names. */
    renderIcon?: (props: WalletIconPresentationProps) => ReactNode
}

const ConnectedWalletIcon = ({ wallet, renderIcon }: { wallet: WalletsIconsProps["wallets"][number], renderIcon?: WalletsIconsProps["renderIcon"] }) => {
    const props: WalletIconPresentationProps = { wallet: wallet as Wallet, className: "h-full w-full", size: 24 }
    return (
        <span className="rounded-md border-2 border-secondary-600 bg-secondary-700 shrink-0 h-6 w-6 overflow-hidden">
            {renderIcon ? renderIcon(props) : <WalletIconView {...props} />}
        </span>
    )
}

export const WalletsIcons = ({ wallets, renderIcon }: WalletsIconsProps) => {
    const t = useTranslation()

    const uniqueWallets = wallets.filter((wallet, index, self) => index === self.findIndex((t) => t.id === wallet.id))

    const firstWallet = uniqueWallets[0]
    const secondWallet = uniqueWallets[1]

    return (
        <div className="-space-x-2 flex" aria-label={t("Connected wallets")}>
            {
                firstWallet?.displayName &&
                <ConnectedWalletIcon wallet={firstWallet} renderIcon={renderIcon} />
            }
            {
                secondWallet?.displayName &&
                <ConnectedWalletIcon wallet={secondWallet} renderIcon={renderIcon} />
            }
            {
                uniqueWallets.length > 2 &&
                <div className="h-6 w-6 shrink-0 rounded-md justify-center p-1 bg-secondary-600 text-primary-text text-xs">
                    <span><span>+</span>{uniqueWallets.length - 2}</span>
                </div>
            }
        </div>
    )
}
