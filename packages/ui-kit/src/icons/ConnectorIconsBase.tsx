import type { ReactNode } from "react";
import { KnownWalletIcon } from "./KnownWalletIcon";

export const IconsWrapper = ({ children, className }: { children: ReactNode, className?: string }) => {
    return <div className={className ?? "-space-x-2 flex"} aria-label="Wallet type">{children}</div>;
};

export const DefaultEvmIcons = ({ iconClassName, className }: { iconClassName: string; className?: string }) => (
    <IconsWrapper className={className}>
        <KnownWalletIcon id="metamask" className={iconClassName} />
        <KnownWalletIcon id="walletconnect" className={iconClassName} />
        <KnownWalletIcon id="rainbow" className={iconClassName} />
        <KnownWalletIcon id="phantom" className={iconClassName} />
    </IconsWrapper>
);
