"use client";
import React, { lazy, Suspense, useMemo, type PropsWithChildren } from "react";
import clsx from "clsx";
import { useSettingsState } from "./settings";
import { VaulDrawer, ConnectDrawerHeaderView, connectHeader } from "@layerswap/ui-kit/internal";
import { useConnectModal } from "@/components/Wallet/WalletModal";
import AppSettings from "@/lib/AppSettings";
import { filterSourceNetworks } from "@/helpers/filterSourceNetworks";
import useWallet from "@/hooks/useWallet";

export { useWalletProvidersReady } from "@layerswap/wallet-core"

const ConnectorsList = lazy(() => import("@layerswap/ui-kit/internal").then(module => ({ default: module.ConnectorsList })));

const ConnectorsListFallback: React.FC = () => (
    <div className="flex h-full w-full items-center justify-center py-10">
        <div className="loader text-[3px]!" />
    </div>
);

/**
 * `helpers/routes.ts` reads `AvailableSourceNetworkTypes` while building route
 * URLs, so it is published during render, before the subtree reads it.
 */
export const AvailableSourceNetworkTypesPublisher: React.FC<PropsWithChildren> = ({ children }) => {
    const { sourceRoutes } = useSettingsState();
    const { providers } = useWallet();
    AppSettings.AvailableSourceNetworkTypes = useMemo(() => filterSourceNetworks(sourceRoutes, providers), [sourceRoutes, providers]);
    return <>{children}</>;
};

export const ConnectModalHost: React.FC = () => {
    const { providers } = useWallet()
    const { goBack, onFinish, open, setOpen, presentation, selectedConnector, selectedMultiChainConnector, placement, dismissible, topContent, fullHeight, hideHeader, title, bottomContent } = useConnectModal()
    const header = connectHeader({
        view: "connect",
        ecosystem: !!selectedMultiChainConnector && !selectedConnector,
        subView: !!(selectedConnector || selectedMultiChainConnector),
        canReturnToAccount: false,
    })

    if (title && !selectedConnector && !selectedMultiChainConnector) {
        header.title = title
    }

    return (
        <VaulDrawer
            show={open && presentation === 'modal'}
            setShow={setOpen}
            onClose={onFinish}
            modalId={"connectNewWallet"}
            placement={placement}
            dismissible={dismissible}
            nonModal
            header={<ConnectDrawerHeaderView header={hideHeader ? { ...header, title: "" } : header} onBack={goBack} />}>
            <VaulDrawer.Snap openFullHeight id='item-1' className={clsx("h-full max-h-[83svh] sm:max-h-full", fullHeight && "openpicker")}>
                {open ? (
                    <div className="flex flex-col gap-2 h-full">
                        {!selectedConnector && !selectedMultiChainConnector ? topContent : null}
                        <div className="flex-1 min-h-0">
                            <Suspense fallback={<ConnectorsListFallback />}>
                                <ConnectorsList
                                    providers={providers}
                                    onFinish={onFinish}
                                    enablePortal={AppSettings.ThemeData?.enablePortal}
                                />
                            </Suspense>
                        </div>
                        {!selectedConnector && !selectedMultiChainConnector ? bottomContent : null}
                    </div>
                ) : null}
            </VaulDrawer.Snap>
        </VaulDrawer>
    );
};
