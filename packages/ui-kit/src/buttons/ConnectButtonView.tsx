import type { ReactNode } from 'react';

export function ConnectButtonView({
    children,
    className,
    disabled,
    onClick,
}: {
    children?: ReactNode;
    className?: string;
    disabled?: boolean;
    onClick?: () => void;
}) {
    return (
        <button
            onClick={onClick}
            data-attr="connect-wallet"
            type="button"
            aria-label="Connect wallet"
            disabled={disabled}
            className={`${className} disabled:opacity-50 disabled:cursor-not-allowed enabled:active:animate-press-down`}
        >
            {children}
        </button>
    );
}
