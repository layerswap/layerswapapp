import { useTranslation } from "../lib/localization"
import { useEffect, useMemo } from "react";
import type { Dispatch, RefObject, SetStateAction, } from "react";
import clsx from "clsx";
import CircularLoader from "../icons/CircularLoader";
import { SearchComponent } from "../common/Search";
import { useWindowDimensions } from "@layerswap/utils/react";
import { isProviderConnectReady } from "@layerswap/wallet-core";
import type { WalletConnectionProvider, WalletModalConnector, } from "@layerswap/wallet-core/types";
import Connector from "./Connector";
import { ProviderPicker } from "./ProviderPicker";
import { ConnectorsListSkeleton } from "./ConnectorsListSkeleton";
import { useScrollActivity } from "./hooks/useScrollActivity";

type ConnectorsBrowserProps = {
    anyProviderHasMore: boolean;
    anyProviderLoadingMore: boolean;
    blockListWhileLoading: boolean;
    connect: (
        connector: WalletModalConnector,
        provider: WalletConnectionProvider
    ) => Promise<void>;
    connectors: WalletModalConnector[];
    featuredProviders: WalletConnectionProvider[];
    filteredProviders: WalletConnectionProvider[];
    loadMoreTriggerRef: RefObject<HTMLDivElement | null>;
    registryError: boolean;
    requestRegistryEntriesFor: (connectors: WalletModalConnector[]) => void;
    retryRegistry: () => void;
    searchValue: string | undefined;
    selectProviders: (providerNames: string[]) => void;
    selectedProviderNames: string[];
    setSearchValue: Dispatch<SetStateAction<string | undefined>>;
    showProviderPicker: boolean;
    showSourcesLoadingTail: boolean;
    enablePortal?: boolean;
    bleedScrollbar?: boolean;
}

export function ConnectorsBrowser({
    anyProviderHasMore,
    anyProviderLoadingMore,
    blockListWhileLoading,
    connect,
    connectors,
    featuredProviders,
    filteredProviders,
    loadMoreTriggerRef,
    registryError,
    requestRegistryEntriesFor,
    retryRegistry,
    searchValue,
    selectProviders,
    selectedProviderNames,
    setSearchValue,
    showProviderPicker,
    showSourcesLoadingTail,
    enablePortal,
    bleedScrollbar = true,
}: ConnectorsBrowserProps) {
    const t = useTranslation();
    const { isMobile } = useWindowDimensions()
    const { isScrolling, handleScroll } = useScrollActivity()
    const providerByName = useMemo(
        () => new Map(featuredProviders.map(provider => [provider.name, provider])),
        [featuredProviders]
    )
    const showLoadingTail = (
        anyProviderHasMore
        || anyProviderLoadingMore
        || showSourcesLoadingTail
    )

    useEffect(() => {
        if (blockListWhileLoading) return
        requestRegistryEntriesFor(connectors)
    }, [blockListWhileLoading, connectors, requestRegistryEntriesFor])

    return (
        <div className="text-primary-text space-y-3 flex flex-col w-full styled-scroll relative h-full">
            <div className="flex items-center gap-3 pt-1">
                <SearchComponent
                    searchQuery={searchValue || ""}
                    setSearchQuery={setSearchValue}
                    placeholder={t("Search through 500+ wallets...")}
                    containerClassName="w-full mb-0!"
                    className="bg-transparent!"
                />
                {showProviderPicker && (
                    <ProviderPicker
                        providers={filteredProviders}
                        selectedProviderNames={selectedProviderNames}
                        setSelectedProviderNames={selectProviders}
                    />
                )}
            </div>
            <div
                onScroll={handleScroll}
                className={clsx(
                    "overflow-y-scroll scrollbar:!w-1.5 scrollbar:!h-1.5 overflow-x-hidden scrollbar-thumb:bg-transparent",
                    {
                        "-mr-4 pr-2": bleedScrollbar,
                        "h-[calc(100svh-160px)]": isMobile && enablePortal,
                        "styled-scroll": isScrolling,
                    }
                )}
            >
                {blockListWhileLoading ? (
                    <ConnectorsListSkeleton />
                ) : (
                    <>
                        <div className="grid grid-cols-2 gap-2">
                            {connectors.map(connector => {
                                const provider = providerByName.get(connector.providerName)
                                return (
                                    <Connector
                                        key={connector.id}
                                        connector={connector}
                                        onClick={() => {
                                            if (provider) void connect(connector, provider)
                                        }}
                                        isRecent={connector.isRecent}
                                        isProviderReady={isProviderConnectReady(provider)}
                                    />
                                )
                            })}
                        </div>
                        {!connectors.length && !showLoadingTail && !registryError && (
                            <p role="status" className="py-4 text-center text-sm text-secondary-text">
                                {searchValue ? t("No matching wallets") : t("No other wallets available")}
                            </p>
                        )}
                        {showLoadingTail && (
                            <div
                                ref={loadMoreTriggerRef}
                                className="col-span-2 flex justify-center items-center pt-2.5"
                            >
                                <CircularLoader className="w-8 h-8 animate-spin" />
                            </div>
                        )}
                        {registryError && !showSourcesLoadingTail && (
                            <div className="col-span-2 flex justify-center items-center gap-1.5 pt-2.5 pb-1">
                                <p className="text-sm text-secondary-text">
                                    {t("Some wallets couldn't be loaded.")}
                                </p>
                                <button
                                    type="button"
                                    onClick={retryRegistry}
                                    className="text-sm text-primary-text underline hover:no-underline"
                                >
                                    {t("Retry")}
                                </button>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    )
}
