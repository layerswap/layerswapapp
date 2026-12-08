"use client";
import { FC, useCallback, useState } from "react";
import clsx from "clsx";
import { Partner } from "@/Models/Partner";
import { PanelLayoutView, ResponsiveModal, connectHeader, connectTransitionKey } from "@layerswap/ui-kit/internal";
import { useConnectModal } from "@/components/Wallet/WalletModal";
import { DepositStep, DepositStepProvider, useDepositStep } from "./depositStepContext";
import type { DepositMethodId } from "@layerswap/widget-types";
import { DepositSelectionProvider } from "./depositSelectionContext";
import { DepositPrefetchProvider } from "./depositPrefetchContext";
import DepositHeader from "./DepositHeader";
import MethodPicker from "./Options/MethodPicker";
import WalletFlow from "./Wallet";
import TransferCrypto from "./TransferCrypto";
import type { SupportedDestination } from "@layerswap/widget-types";
import { Widget } from "@/components/Widget/Index";
import { PoweredByFooter } from "@/components/Widget/Footer";
import AppSettings from "@/lib/AppSettings";
import { DepositSettingsProvider } from "@/context/depositSettings";
import ThemeWrapper from "@/components/themeWrapper";
import useAllWithdrawalBalances from "@/hooks/useAllWithdrawalBalances";
import { DepositLoading, LayerswapProvider } from "@/index";
import { LayerswapContextProps } from "@/context/LayerswapProvider";

export type DepositMode = "inline" | "button";

export type DepositProps = {
    partner?: Partner;
    /** The single destination network and its allowed tokens. The network is
     * fixed; the user picks one of the tokens via the token dropdown. */
    destination: SupportedDestination;
    /** Recipient address on the destination network. Required — the deposit
     * widget never asks the end user for this. */
    destinationAddress: string;
    /** "inline" (default) renders the widget directly. "button" renders a Deposit
     * button that opens the widget inside a dialog. */
    mode?: DepositMode;
    /** Title shown in the widget header. Defaults to "Deposit". */
    title?: string;
    /** Label for the trigger button when mode="button". Defaults to "Deposit". */
    buttonLabel?: string;
    /** Extra className applied to the trigger button when mode="button". */
    buttonClassName?: string;
    /** When true, show the "Send to" destination address row in the quote
     * summary. The deposit widget's recipient is the integrator's own locked
     * address, so the row is often redundant for the end user. Defaults to false. */
    showDestinationAddress?: boolean;
    actionButtonText?: string;
    /** Default amount (in USD) seeded into the wallet flow once the user
     * picks a source token. Defaults to $1. Set to 0 to disable seeding. */
    defaultAmountUsd?: number;
    /** The deposit funding methods to offer, e.g. `['wallet','deposit_address']`.
     * Acts as an allow-list: only listed methods can appear (a method also still
     * needs its own runtime condition). Defaults to all available methods. */
    methods?: DepositMethodId[];
};

const StepRouter: FC<{ step: DepositStep; partner?: Partner; hasWalletMethods: boolean }> = ({
    step,
    partner,
    hasWalletMethods,
}) => {
    switch (step) {
        case "method-picker": return <MethodPicker />;
        case "transfer-crypto": return <TransferCrypto partner={partner} showDestinationPicker={!hasWalletMethods} />;
        case "wallet-connect":
        case "wallet-source":
        case "wallet-amount":
        case "wallet-processing": return <WalletFlow partner={partner} />;
        default: {
            void (step satisfies never);
            return null;
        }
    }
};

const DepositForm: FC<Pick<DepositProps, "partner" | "title"> & { onClose?: () => void }> = ({ partner, title, onClose }) => {
    const { step, back, hasWalletMethods } = useDepositStep();
    const { selectedConnector, selectedMultiChainConnector, goBack } = useConnectModal();

    const connect = connectHeader({
        view: "connect",
        ecosystem: !!selectedMultiChainConnector && !selectedConnector,
        subView: !!(selectedConnector || selectedMultiChainConnector),
        canReturnToAccount: false,
    });
    const headerTitle = step === "wallet-connect" ? connect.title : title;
    const headerBack = step === "wallet-connect" && connect.canGoBack ? goBack : back;
    useAllWithdrawalBalances();

    return (
        <PanelLayoutView
            header={<DepositHeader title={headerTitle} onClose={onClose} onBack={headerBack} />}
            footer={!AppSettings.ThemeData?.hidePoweredBy && <PoweredByFooter />}
            transitionKey={connectTransitionKey(step, !!selectedMultiChainConnector, !!selectedConnector)}
        >
            <StepRouter step={step} partner={partner} hasWalletMethods={hasWalletMethods} />
        </PanelLayoutView>
    );
};

const DepositCard: FC<Pick<DepositProps, "partner" | "destination" | "destinationAddress" | "showDestinationAddress" | "title" | "actionButtonText" | "defaultAmountUsd" | "methods"> & { onClose?: () => void }> = ({ partner, destination, destinationAddress, showDestinationAddress, title, actionButtonText, defaultAmountUsd, methods, onClose }) => {
    return (
        <DepositSettingsProvider value={{
            showDestinationAddress,
            actionButtonText,
            defaultAmountUsd,
            methods,
        }}>
            <ThemeWrapper>
                <Widget hideMenu fitHeight>
                    <DepositSelectionProvider destination={destination} destinationAddress={destinationAddress}>
                        <DepositStepProvider>
                            <DepositPrefetchProvider>
                                <DepositForm partner={partner} title={title} onClose={onClose} />
                            </DepositPrefetchProvider>
                        </DepositStepProvider>
                    </DepositSelectionProvider>
                </Widget>
            </ThemeWrapper>
        </DepositSettingsProvider>
    );
};

export const DepositComponent: FC<DepositProps> = ({ mode = "inline", buttonLabel = "Deposit", buttonClassName, ...props }) => {
    const [open, setOpen] = useState(false);
    const { cancel } = useConnectModal();

    // Closing the deposit surface — via Escape, the in-widget close button, or
    // (on mobile) drag-to-dismiss — must also cancel any in-flight wallet
    // connection so a pending connect() promise doesn't dangle. cancel() resolves
    // that promise with `undefined` and is a no-op when nothing is connecting.
    const closeDeposit = useCallback(() => {
        setOpen(false);
        cancel();
    }, [cancel]);
    const handleOpenChange = useCallback(
        (next: boolean) => {
            if (next) setOpen(true);
            else closeDeposit();
        },
        [closeDeposit],
    );

    if (mode === "button") {
        const triggerButton = (
            <button
                type="button"
                className={clsx(
                    "navigation-focus-ring-text-bold-lg enabled:active:animate-press-down bg-primary-500 text-primary-buttonTextColor font-medium rounded-full px-6 py-2 hover:brightness-110 transition duration-200 ease-in-out focus:outline-none",
                    buttonClassName,
                )}
            >
                {buttonLabel}
            </button>
        );

        return (
            <ResponsiveModal open={open} onOpenChange={handleOpenChange} trigger={triggerButton} title={props.title || buttonLabel}>
                <DepositCard {...props} onClose={closeDeposit} />
            </ResponsiveModal>
        );
    }
    return <DepositCard {...props} />;
};

export const Deposit: FC<LayerswapContextProps & DepositProps> = ({ callbacks, config, walletProviders, children, ...depositProps }) => {
    const resolvedConfig: LayerswapContextProps['config'] = {
        ...config,
        loadingComponent: <DepositLoading />
    }
    return (
        <LayerswapProvider callbacks={callbacks} config={resolvedConfig} walletProviders={walletProviders}>
            <DepositComponent {...depositProps} />
        </LayerswapProvider>
    );
}

export default Deposit;
