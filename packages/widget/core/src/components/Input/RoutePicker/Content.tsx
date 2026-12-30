import { FC, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { NetworkElement, RowElement } from "@/Models/Route";
import { useVirtualizer } from "@/lib/virtual";
import { Accordion } from "@layerswap/ui-kit/internal";
import Row from "./Rows";
import { EXCHANGE_GROUP } from "./Rows/ExchangeRows";
import type { Exchange } from "@/Models/Exchange";
import { LayoutGroup, motion } from "framer-motion";
import { NetworkRoute, Token } from "@layerswap/widget-types";
import useWallet from "@/hooks/useWallet";
import { useProvidersConnectReady } from "@layerswap/wallet-core";
import { ConnectWalletButton } from "@layerswap/ui-kit/internal";
import { SwapDirection } from "@/components/Pages/Swap/Form/SwapFormValues";
import clsx from "clsx";
import RouteSearch from "./RouteSearch";
import NavigatableList from "@/components/NavigatableList";
import { useSelectorState } from "@/components/Select/Selector/Index";

export type ContentProps = {
    onSelect: (route: NetworkRoute, token: Token) => Promise<void> | void;
    onSelectExchange?: (exchange: Exchange) => void;
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    /** The query `rowElements` were built from; may lag behind `searchQuery`. */
    resultsQuery: string;
    rowElements: RowElement[];
    selectedRoute: string | undefined;
    selectedToken: string | undefined;
    direction: SwapDirection;
    partialPublished?: boolean;
    hideTokenSwitch?: boolean;
    hideBalances?: boolean;
    hideConnectButton?: boolean;
}

export const Content: FC<ContentProps> = (props) => {
    const [isItemsScrolling, setIsItemsScrolling] = useState(false);
    const onSelectRef = useRef(props.onSelect);
    useLayoutEffect(() => { onSelectRef.current = props.onSelect; });
    const onSelectExchangeRef = useRef(props.onSelectExchange);
    useLayoutEffect(() => { onSelectExchangeRef.current = props.onSelectExchange; });
    const onSelectExchange = useCallback((exchange: Exchange) => onSelectExchangeRef.current?.(exchange), []);
    const onSelect = useCallback((route: NetworkRoute, token: Token) => onSelectRef.current(route, token), []);

    return <>
        <RouteSearch searchQuery={props.searchQuery} setSearchQuery={props.setSearchQuery} shouldFocus={true} direction={props.direction} />
        <Items {...props} onSelect={onSelect} onSelectExchange={onSelectExchange} searchQuery={props.resultsQuery} isSearchPending={props.searchQuery !== props.resultsQuery} isScrolling={isItemsScrolling} setIsScrolling={setIsItemsScrolling} />
    </>
}

const Items: FC<ContentProps & { onSelectExchange: (exchange: Exchange) => void; isScrolling: boolean; setIsScrolling: (isScrolling: boolean) => void; isSearchPending: boolean; }> = ({ searchQuery, setSearchQuery, rowElements, selectedToken, selectedRoute, direction, onSelect, onSelectExchange, isScrolling, setIsScrolling, isSearchPending, hideTokenSwitch, hideBalances, hideConnectButton }) => {
    const parentRef = useRef<HTMLDivElement>(null)
    const [openValues, setOpenValues] = useState<string[]>(selectedRoute ? [selectedRoute] : [])
    const { wallets } = useWallet()
    const { shouldFocus } = useSelectorState();

    const isSingleNetwork = useMemo(() => {
        if (!searchQuery) return false;
        return rowElements.filter(r => r.type === 'network').length === 1;
    }, [searchQuery, rowElements]);

    const onReset = useMemo(
        () => searchQuery ? (() => { }) : undefined,
        [searchQuery]
    );

    useEffect(() => {
        if (!isSingleNetwork) return;
        const network = rowElements.find(r => r.type === 'network') as NetworkElement;
        if (network) {
            setOpenValues(prev =>
                prev.includes(network.route.name) ? prev : [...prev, network.route.name]
            );
        }
    }, [isSingleNetwork, rowElements]);


    const isProvidersReady = useProvidersConnectReady()

    const scrollTimeout = useRef<any>(null);

    const handleScroll = () => {
        setIsScrolling(true);

        if (scrollTimeout.current) clearTimeout(scrollTimeout.current);

        scrollTimeout.current = setTimeout(() => {
            setIsScrolling(false);
        }, 1000);
    };

    useEffect(() => {
        return () => clearTimeout(scrollTimeout.current as any);
    }, []);

    const toggleAccordionItem = useCallback((value: string) => {
        setOpenValues((prev) =>
            prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]
        )
    }, [])

    const virtualizer = useVirtualizer({
        count: rowElements.length,
        estimateSize: (index) => {
            const item = rowElements[index];
            if (item.type === 'exchange_group') {
                return openValues.includes(EXCHANGE_GROUP) ? 52 + item.exchanges.length * 52 + 20 : 52;
            }
            const key = (item as any)?.route?.name || (item as any)?.symbol;
            const isOpen = openValues.includes(key);
            // Better size estimation based on open state
            if (isOpen && (item.type === 'network' || item.type === 'grouped_token')) {
                const tokenCount = item.type === 'network'
                    ? item.route.tokens.length
                    : item.items.length;
                // Base header (52) + tokens (each ~52px) + padding
                return 52 + (tokenCount * 52) + 20;
            }
            return 52;
        },
        getScrollElement: () => parentRef.current,
        overscan: 15
    })

    useEffect(() => {
        if (isSingleNetwork) virtualizer.measure();
    }, [openValues])

    const items = virtualizer.getVirtualItems()

    useEffect(() => {
        return () => setSearchQuery('')
    }, [])

    return <NavigatableList
        enabled={shouldFocus}
        isPending={isSearchPending}
        onReset={onReset}
        navigateToFirstChild={isSingleNetwork}
    >
        <LayoutGroup>
            <motion.div
                layoutScroll
                onScroll={handleScroll}
                className={clsx(
                    "select-text in-has-[.hide-main-scrollbar]:overflow-y-hidden overflow-y-auto overflow-x-hidden scrollbar:w-1! scrollbar:h-1! pr-0.5 scrollbar-thumb:bg-transparent h-full",
                    { "styled-scroll!": isScrolling }
                )}
                ref={parentRef}
            >
                {
                    !hideConnectButton && wallets.length === 0 && direction === 'from' && !searchQuery &&
                    <ConnectWalletButton
                        descriptionText="Connect your wallet to browse your assets and choose easier"
                        className="w-full my-2.5"
                        disabled={!isProvidersReady}
                    />
                }
                <div className="relative">
                    <Accordion type="multiple" value={openValues}>
                        <div>
                            <div
                                style={{
                                    height: virtualizer.getTotalSize(),
                                    width: '100%',
                                    position: 'relative',
                                }}
                            >
                                <div className="sticky top-0 z-50" id="sticky_accordion_header" />
                                <div
                                    style={{
                                        position: 'absolute',
                                        top: 0,
                                        left: 0,
                                        width: '100%',
                                        transform: `translateY(${items[0]?.start ? (items[0]?.start - 0) : 0}px)`,
                                    }}>
                                    {items.map((virtualRow) => {
                                        const data = rowElements?.[virtualRow.index]
                                        const key = ((data as any)?.route as any)?.name || virtualRow.key;
                                        return <div
                                            className="py-1 box-border w-full overflow-hidden select-none"
                                            key={key}
                                            data-index={virtualRow.index}
                                            ref={virtualizer.measureElement}>
                                            <Row
                                                index={virtualRow.index}
                                                scrollContainerRef={parentRef}
                                                openValues={openValues}
                                                onSelect={onSelect}
                                                onSelectExchange={onSelectExchange}
                                                direction={direction}
                                                item={data}
                                                selectedRoute={selectedRoute}
                                                selectedToken={selectedToken}
                                                searchQuery={searchQuery}
                                                toggleContent={toggleAccordionItem}
                                                hideTokenSwitch={hideTokenSwitch}
                                                hideBalances={hideBalances}
                                            />
                                        </div>
                                    })}
                                </div>
                            </div>
                        </div>
                    </Accordion>
                </div>
            </motion.div>
        </LayoutGroup>
    </NavigatableList>
}
