import { useTranslation, useLocalization } from "@layerswap/ui-kit/localization"
import { type Wallet } from '@layerswap/widget-types';
import { ChevronUp, Plug, Plus, RefreshCw } from 'lucide-react'
import { FC, ReactElement, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import clsx from "clsx";
import HistorySummary from "./HistorySummary";
import useWallet from "@/hooks/useWallet"
import Snippet, { HistoryItemSceleton } from "./Snippet"
import { groupBy } from "@/components/utils/groupBy"
import { ConnectButton } from "@layerswap/ui-kit/internal"
import { useVirtualizer } from '@/lib/virtual'
import SwapDetails from "./SwapDetailsComponent"
import { useSettingsState } from "@/context/settings";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@layerswap/ui-kit/internal";
import { useSwapHistoryData } from "@/hooks/useSwapHistoryData";
import { SwapDataProvider, SwapDataStateContext } from '@/context/swap';
import { useSwapTransactionStore } from '@/stores/swapTransactionStore';
import { useHistoryFilters } from '@/hooks/useHistoryFilters';
import { useSwapByTransactionHash } from '@/hooks/useSwapByTransactionHash';
import { FilterNetworkOption } from './Filters/types';
import { SwapResponse } from '@/lib/apiClients/layerSwapApiClient';
import Filters from './Filters';
import { shouldDisplay } from './Filters/filterSwaps';
import NoMatches from './Filters/NoMatches';
import SearchResult from './Filters/SearchResult';
import AppSettings from '@/lib/AppSettings';
import { getHistoryWalletAddresses, MAX_HISTORY_ADDRESSES } from '@/lib/historyWalletAddresses';

type ListProps = {
    statuses?: string | number;
    refreshing?: boolean;
    onNewTransferClick?: () => void
}

const Comp: FC<ListProps> = ({ onNewTransferClick }) => {
    const t = useTranslation();
    const { networks } = useSettingsState()
    const { wallets } = useWallet()

    const historyWalletAddresses = useMemo(
        () => getHistoryWalletAddresses(wallets, networks),
        [wallets, networks]
    )

    const historyAddressValues = useMemo(
        () => historyWalletAddresses.map(item => item.address),
        [historyWalletAddresses]
    )

    const {
        searchQuery, setSearchQuery,
        walletAddresses, selectedWalletAddrs, walletSelectionCustomized, toggleWalletAddress,
        networkNames, toggleNetworkName,
        clearFilters,
        filtersActive,
    } = useHistoryFilters({ addresses: historyAddressValues })

    const effectiveAddresses = selectedWalletAddrs ?? historyAddressValues
    const { pendingDeposit, completed, isLoadingAny, isValidatingAny } = useSwapHistoryData(effectiveAddresses, networkNames)
    const search = useSwapByTransactionHash(searchQuery)

    const networkOptions = useMemo<FilterNetworkOption[]>(() =>
        networks
            .map(n => ({ name: n.name, display_name: n.display_name ?? n.name, logo: n.logo ?? '' }))
            .sort((a, b) => a.display_name.localeCompare(b.display_name)),
        [networks]
    )

    const filtersNode = useMemo(() => (
        <Filters
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            walletAddresses={walletAddresses}
            walletSelectionCustomized={walletSelectionCustomized}
            toggleWalletAddress={toggleWalletAddress}
            networkNames={networkNames}
            toggleNetworkName={toggleNetworkName}
            wallets={wallets}
            historyWalletAddresses={historyWalletAddresses}
            networks={networkOptions}
            onClearAll={clearFilters}
        />
    ), [
        wallets,
        historyWalletAddresses,
        networkOptions,
        searchQuery, setSearchQuery,
        walletAddresses, walletSelectionCustomized, toggleWalletAddress,
        networkNames, toggleNetworkName,
        clearFilters,
    ])

    const noAccounts = wallets.length === 0
    if (noAccounts) return <ConnectWalletCard />

    return (
        <div className="relative flex flex-col h-full min-h-0">
            {filtersNode}
            {historyWalletAddresses.length > MAX_HISTORY_ADDRESSES ? (
                <p className="pb-3 text-sm text-secondary-text">
                    {t("Showing swaps for")} {effectiveAddresses.length} {t("of")} {historyWalletAddresses.length} {t("connected wallet addresses. Select wallets to change which addresses are included.")}
                </p>
            ) : null}
            <div className="flex-1 min-h-0">
                <SwapsList
                    search={search}
                    wallets={wallets}
                    pendingDeposit={pendingDeposit}
                    completed={completed}
                    isLoadingAny={isLoadingAny}
                    isValidatingAny={isValidatingAny}
                    filtersActive={filtersActive}
                    clearFilters={clearFilters}
                    onNewTransferClick={onNewTransferClick}
                />
            </div>
        </div>
    )
}

type SwapHistoryData = ReturnType<typeof useSwapHistoryData>

type SwapsListProps = {
    search: ReturnType<typeof useSwapByTransactionHash>
    wallets: Wallet[]
    pendingDeposit: SwapHistoryData['pendingDeposit']
    completed: SwapHistoryData['completed']
    isLoadingAny: boolean
    isValidatingAny: boolean
    filtersActive: boolean
    clearFilters: () => void
    onNewTransferClick?: () => void
}

const SwapsList: FC<SwapsListProps> = ({
    search,
    wallets,
    pendingDeposit,
    completed,
    isLoadingAny,
    isValidatingAny,
    filtersActive,
    clearFilters,
    onNewTransferClick,
}) => {
    const t = useTranslation();
    const [showAll, setShowAll] = useState(false)
    const [expanded, setExpanded] = useState<string | undefined>(undefined)
    const [isScrolling, setIsScrolling] = useState(false)
    const parentRef = useRef<HTMLDivElement>(null)
    const scrollTimeout = useRef<ReturnType<typeof setTimeout> | null>(null)
    const swapTransactions = useSwapTransactionStore(s => s.swapTransactions)
    const pendingSubmissions = useSwapTransactionStore(s => s.pendingSubmissions)

    const handleScroll = useCallback(() => {
        if (!isScrolling) setIsScrolling(true)
        if (scrollTimeout.current) clearTimeout(scrollTimeout.current)
        scrollTimeout.current = setTimeout(() => setIsScrolling(false), 1000)
    }, [isScrolling])

    useEffect(() => {
        return () => {
            if (scrollTimeout.current) clearTimeout(scrollTimeout.current)
        }
    }, [])

    const pendingSwaps = useMemo(
        () => pendingDeposit.swaps.filter(s => shouldDisplay(s, swapTransactions, pendingSubmissions)),
        [pendingDeposit.swaps, swapTransactions, pendingSubmissions]
    )
    const filteredCompleted = useMemo(
        () => completed.swaps.filter(s => shouldDisplay(s, swapTransactions, pendingSubmissions)),
        [completed.swaps, swapTransactions, pendingSubmissions]
    )

    const grouppedSwaps = useMemo(() => Object
        .entries(groupBy(filteredCompleted, ({ swap }) => new Date(swap.created_date).setHours(0, 0, 0, 0).toString()))
        .map(([key, values]) => ({ key, values })), [filteredCompleted])

    const flattenedSwaps = useMemo(
        () => grouppedSwaps.flatMap(g => [g.key, ...g.values] as (string | SwapResponse)[]),
        [grouppedSwaps]
    )

    const list = useMemo(
        () => [...(showAll ? pendingSwaps : pendingSwaps.slice(0, 1)), ...flattenedSwaps],
        [showAll, pendingSwaps, flattenedSwaps]
    )

    const hiddenPendingCount = Math.max(0, pendingSwaps.length - 1)
    const pendingHaveMorepages = pendingDeposit.hasMore
    const hasAnySwaps = pendingDeposit.swaps.length + completed.swaps.length > 0

    const rowVirtualizer = useVirtualizer({
        count: list.length,
        getScrollElement: () => parentRef.current,
        estimateSize: () => 35,
        getItemKey: (index) => {
            const item = list[index]
            if (typeof item === 'string') return `date-${item}`
            return `swap-${String(item?.swap?.id ?? `${item?.swap?.created_date}-${index}`)}`
        },
    })
    const items = rowVirtualizer.getVirtualItems()

    useEffect(() => {
        if (!expanded) return
        const stillPresent = list.some(item =>
            typeof item !== 'string' && String(item?.swap?.id) === expanded
        )
        if (!stillPresent) setExpanded(undefined)
    }, [list, expanded])

    useEffect(() => {
        setExpanded(undefined)
    }, [search.isActive])

    const handleLoadMore = async () => {
        if (completed.hasMore) await completed.loadMore()
    }
    const handleLoadMorePendingSwaps = async () => {
        await pendingDeposit.loadMore()
    }

    if (search.isActive) {
        return <SearchResult isLoading={search.isLoading} swap={search.swap} wallets={wallets} />
    }

    if ((isLoadingAny || isValidatingAny) && list.length === 0) {
        return <Snippet />
    }

    if (!list.length) {
        if (filtersActive && hasAnySwaps) return <NoMatches onClear={clearFilters} />
        return <BlankHistory onNewTransferClick={onNewTransferClick} />
    }

    return (
        <div
            ref={parentRef}
            onScroll={handleScroll}
            className={clsx('h-full overflow-y-scroll overflow-x-hidden -mr-4 pr-2 scrollbar:w-1.5! scrollbar:h-1.5! scrollbar-thumb:bg-transparent', {
                'styled-scroll': isScrolling,
            })}
        >
            <div
                style={{
                    height: rowVirtualizer.getTotalSize(),
                    width: '100%',
                    position: 'relative',
                }}
            >
                <div
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${items[0]?.start ? (items[0]?.start - 0) : 0}px)`,
                    }}
                >
                    <Accordion
                        type="single"
                        collapsible
                        value={expanded}
                        onValueChange={(v: string | undefined) => setExpanded(v)}
                        className="w-full"
                    >
                        {items.map((virtualRow) => {
                            const data = list[virtualRow.index]

                            if (typeof data === 'string') {
                                return (
                                    <div
                                        key={virtualRow.key}
                                        data-index={virtualRow.index}
                                        ref={rowVirtualizer.measureElement}
                                    >
                                        <div className="w-full pb-3 last:mb-0">
                                            {data !== 'Pending' &&
                                                <p className="text-sm text-secondary-text font-normal pl-2">
                                                    <DaysAgo dateInput={data} />
                                                </p>
                                            }
                                        </div>
                                    </div>
                                )
                            }

                            const swap = data
                            if (!swap) return <></>

                            const swapId = String(swap?.swap?.id ?? `${swap?.swap?.created_date}-${virtualRow.index}`)

                            const pendingSwapsLength = showAll ? pendingSwaps.length : Math.min(1, pendingSwaps.length)
                            const endOfPendingSwaps = virtualRow.index === (pendingSwapsLength - 1)
                            const shouldShowToggleButton = hiddenPendingCount > 0 && endOfPendingSwaps

                            return (
                                <div
                                    key={virtualRow.key}
                                    data-index={virtualRow.index}
                                    ref={rowVirtualizer.measureElement}
                                    className="mb-3 last:mb-0"
                                >
                                    <AccordionItem value={swapId} className="border-none bg-secondary-500 rounded-3xl">
                                        <AccordionTrigger className={`mb-3 last:mb-0 rounded-3xl transition-shadow ${expanded === swapId ? 'shadow-accordion-open' : ''}`}>
                                            <div className="cursor-pointer">
                                                <HistorySummary swapResponse={swap} wallets={wallets} />
                                            </div>
                                        </AccordionTrigger>
                                        <AccordionContent className="-mt-3">
                                            <div className="flex items-center justify-center px-4 pt-3 pb-2">
                                                <button
                                                    type="button"
                                                    onClick={() => setExpanded(undefined)}
                                                    className="inline-flex items-center gap-1 leading-5 text-sm text-secondary-text hover:text-primary-text transition-colors"
                                                >
                                                    <span>{t("Hide details")}</span>
                                                    <ChevronUp className="w-4 h-4" />
                                                </button>
                                            </div>
                                            <div className="px-4 pb-2">
                                                <SwapDetails swapResponse={swap} />
                                            </div>
                                        </AccordionContent>
                                    </AccordionItem>

                                    {shouldShowToggleButton && (
                                        <div className="w-full flex justify-center mt-4">
                                            <button
                                                type="button"
                                                onClick={() => setShowAll(!showAll)}
                                                className="flex items-center gap-1 text-sm font-normal text-secondary-text hover:text-primary-text px-3 py-1 rounded-lg bg-secondary-400"
                                            >
                                                {showAll ? (
                                                    <ChevronUp className="transition-transform duration-200 w-6 h-6" />
                                                ) : (
                                                    <span className="select-none">+{hiddenPendingCount} {t("more")}</span>
                                                )}
                                            </button>
                                        </div>
                                    )}

                                    {pendingHaveMorepages && virtualRow.index === pendingSwaps.length - 1 &&
                                        <button
                                            disabled={pendingDeposit.isLoading || pendingDeposit.isValidating}
                                            type="button"
                                            onClick={handleLoadMorePendingSwaps}
                                            className="text-primary inline-flex gap-1 items-center justify-center disabled:opacity-80 m-auto w-full"
                                        >
                                            <RefreshCw className={`w-4 h-4 ${(pendingDeposit.isLoading || pendingDeposit.isValidating) && 'animate-spin'}`} />
                                            <span>{t("Load more pending swaps")}</span>
                                        </button>
                                    }
                                    {virtualRow.index === list.length - 1 && completed.hasMore &&
                                        <button
                                            disabled={isLoadingAny || isValidatingAny}
                                            type="button"
                                            onClick={handleLoadMore}
                                            className="text-primary inline-flex gap-1 items-center justify-center disabled:opacity-80 m-auto w-full py-4"
                                        >
                                            <RefreshCw className={`w-4 h-4 ${(isLoadingAny || isValidatingAny) && 'animate-spin'}`} />
                                            <span>{t("Load more")}</span>
                                        </button>
                                    }
                                </div>
                            )
                        })}
                    </Accordion>
                </div>
            </div>
        </div>
    )
}

type HistoryEmptyStateProps = {
    title: string
    description: ReactNode
    action?: ReactNode
}

const HistoryEmptyState: FC<HistoryEmptyStateProps> = ({ title, description, action }) => (
    <div className="w-full h-full min-h-[inherit] flex flex-col justify-between items-center space-y-10">
        <div />
        <div className="w-full h-full flex flex-col justify-center items-center">
            <HistoryItemSceleton className="scale-[.63] w-full shadow-card mr-7" />
            <HistoryItemSceleton className="scale-[.63] -mt-12 shadow-card ml-7 w-full" />
            <div className="mt-2 text-center space-y-2">
                <h1 className="text-secondary-text text-[28px] font-bold tracking-wide">{title}</h1>
                <p className="max-w-xs text-center text-primary-text-tertiary text-base font-normal mx-auto">{description}</p>
            </div>
            {action ? <div className="mt-10">{action}</div> : null}
        </div>
    </div>
)

type BlankHistoryProps = {
    onNewTransferClick?: () => void,
}

const BlankHistory = ({ onNewTransferClick }: BlankHistoryProps) => {
    const t = useTranslation()
    return (
        <HistoryEmptyState
            title={t("No Transfer History")}
            description={t("Transfers you make with this wallet/account will appear here after execution.")}
            action={
                <a onClick={onNewTransferClick} href={"/"} className="flex items-center gap-2 text-base text-secondary-text font-normal bg-secondary-500 hover:bg-secondary-400 py-2 px-3 rounded-lg">
                    <Plus className="w-4 h-4" />
                    <p>{t("New Transfer")}</p>
                </a>
            }
        />
    )
}

const ConnectWalletCard = () => {
    const t = useTranslation()
    return (
        <HistoryEmptyState
            title={t("Connect wallet")}
            description={
                <>
                    <span>{t("In order to see your transfer history you need to connect your wallet. You can also see history by address in the")} </span>
                    <a href={AppSettings.ExplorerURl} target="_blank" rel="noopener noreferrer" aria-label={t("Open Layerswap explorer (opens in new tab)")} className="text-primary hover:underline">{t("explorer")}</a>
                    <span>.</span>
                </>
            }
            action={
                <ConnectButton>
                    <div className="flex items-center gap-2 text-base text-secondary-text font-normal bg-secondary-500 hover:bg-secondary-400 py-2 px-3 rounded-lg">
                        <Plug className="w-4 h-4" />
                        <p>{t("Connect Wallet")}</p>
                    </div>
                </ConnectButton>
            }
        />
    )
}

type DaysAgoProps = {
    dateInput: string
}
function DaysAgo({ dateInput }: DaysAgoProps) {
    const { locale, t } = useLocalization();
    const inputDate = new Date(Number(dateInput));
    const today = new Date().setHours(0, 0, 0, 0);
    // Both are local midnights. A day can be 23 or 25 hours across DST.
    const dayDiff = Math.round((today - inputDate.getTime()) / 86_400_000);

    switch (dayDiff) {
        case 0: return t("Today");
        case 1: return t("Yesterday");
        case 2: return t("2 days ago");
        case 3: return t("3 days ago");
        case 4: return t("4 days ago");
        case 5: return t("5 days ago");
        case 6: return t("6 days ago");
        default:
            return inputDate.toLocaleDateString(locale);
    }
}

const HistoryListWrapper = ({ children }: { children: ReactNode }): ReactElement => {
    const context = useContext(SwapDataStateContext)
    if (context) {
        return <>{children}</>
    }
    return (
        <SwapDataProvider>
            {children}
        </SwapDataProvider>
    )
}

const HistoryList = (props: ListProps) => {
    return (
        <HistoryListWrapper>
            <Comp {...props} />
        </HistoryListWrapper>
    )
}


export default HistoryList
