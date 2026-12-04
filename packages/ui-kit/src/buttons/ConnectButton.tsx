'use client'
import { ReactNode } from "react";
import { useWallet } from "@layerswap/wallet-core";
import { useWalletListAdapters } from "@/lib/adapters";
import { ConnectButtonView } from "./ConnectButtonView";

const ConnectButton = ({
    children,
    className,
    disabled,
}: {
    children: ReactNode;
    className?: string;
    disabled?: boolean;
}) => {
    const adapters = useWalletListAdapters()
    const { providers } = useWallet(adapters.networks)
    const filteredProviders = providers.filter(p => !!p.autofillSupportedNetworks)

    return (
        <ConnectButtonView onClick={async () => { await adapters.connect() }} disabled={disabled ?? filteredProviders.length == 0} className={className}>
            {children}
        </ConnectButtonView>
    )
};

export default ConnectButton;
