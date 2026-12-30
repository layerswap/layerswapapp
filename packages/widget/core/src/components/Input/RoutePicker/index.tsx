import { useFormikContext } from "formik";
import { FC, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Selector, SelectorContent, SelectorTrigger } from "@/components/Select/Selector/Index";
import { SelectedRouteDisplay } from "./Routes";
import { useInitialSettings, useSettingsState } from "@/context/settings";
import useExchangeNetworks, { exchangeSupports } from "@/hooks/useExchangeNetworks";
import type { Exchange } from "@/Models/Exchange";
import useFormRoutes, { useRouteElements } from "@/hooks/useFormRoutes";
import Balance from "../Amount/Balance";
import { Content } from "./Content";
import { NetworkRoute, Token } from "@layerswap/widget-types";
import { SwapQuote } from "@/lib/apiClients/layerSwapApiClient";
import { QuoteTokenPrices } from "@/hooks/useFee";
import PickerWalletConnect from "./RouterPickerWalletConnect";
import { swapInProgress } from "@/components/utils/swapUtils";
import { updateForm } from "@/components/Pages/Swap/Form/updateForm";
import clsx from "clsx";
import { SwapDirection, SwapFormValues } from "@/components/Pages/Swap/Form/SwapFormValues";
import useSuggestionsLimit from "@/hooks/useSuggestionsLimit";
import useWallet from "@/hooks/useWallet";
import { widgetTelemetry } from '@/lib/widgetTelemetry';

const RoutePicker: FC<{ direction: SwapDirection, className?: string, minAllowedAmount?: number, maxAllowedAmount?: number, quote?: SwapQuote, quoteTokenPrices?: QuoteTokenPrices, hideBalance?: boolean, onTriggerClick?: () => void }> = ({ direction, className, minAllowedAmount, maxAllowedAmount, quote, quoteTokenPrices, hideBalance = false, onTriggerClick }) => {
    const {
        values,
        setFieldValue,
        setValues,
    } = useFormikContext<SwapFormValues>();

    const ref = useRef<HTMLDivElement>(null);

    const { allRoutes, isLoading, selectedRoute, selectedToken } = useFormRoutes({ direction, values })
    const exchanges = useSourceExchanges(direction)
    const { networks: exchangeNetworks } = useExchangeNetworks({
        exchange: direction === 'from' ? values.fromExchange : undefined,
        destinationNetwork: values.to?.name,
        destinationToken: values.toAsset?.symbol,
    })
    const currencyFieldName = direction === 'from' ? 'fromAsset' : 'toAsset';

    useEffect(() => {
        const updateValues = async () => {
            if (!selectedRoute || !selectedToken || !allRoutes || swapInProgress.current) return;

            const updatedRoute = allRoutes.find(r => r.name === selectedRoute.name);
            const updatedToken = updatedRoute?.tokens?.find(t => t.symbol === selectedToken.symbol);

            if (direction === 'to' && updatedRoute && updatedRoute.refuel_asset !== selectedRoute.refuel_asset) {
                setFieldValue('to', updatedRoute, false)
            }

            if (updatedToken === selectedToken) return;

            if (updatedRoute && updatedToken) {
                await updateForm({
                    formDataKey: currencyFieldName,
                    formDataValue: updatedToken,
                    shouldValidate: true,
                    setFieldValue
                })
            }
        };

        updateValues();
    }, [selectedRoute, selectedToken, allRoutes, direction, setFieldValue]);

    const handleSelect = useCallback(async (route: NetworkRoute, token: Token) => {
        widgetTelemetry.interaction(direction === 'from' ? 'select_source_route' : 'select_destination_route', 'selection', true,
            { selected_network: route.name, selected_token: token.symbol })
        swapInProgress.current = false;
        if (direction === 'from' && exchangeNetworks && !exchangeSupports(exchangeNetworks, route.name, token.symbol)) {
            await setFieldValue('fromExchange', undefined, false)
        }
        await updateForm({
            formDataKey: currencyFieldName,
            formDataValue: token,
            shouldValidate: true,
            setFieldValue
        })
        await updateForm({
            formDataKey: direction,
            formDataValue: route,
            shouldValidate: true,
            setFieldValue
        })
    }, [currencyFieldName, direction, exchangeNetworks])

    const handleSelectExchange = useCallback((exchange: Exchange) => {
        widgetTelemetry.interaction('select_source_exchange', 'selection', true)
        swapInProgress.current = false;
        setValues(current => ({ ...current, fromExchange: exchange, depositMethod: 'deposit_address' }), true)
    }, [setValues])

    const showBalance = !hideBalance && (direction === 'to' || values.depositMethod === 'wallet')
    const triggerDataAttr = direction === "from" ? "from-route-picker" : "to-route-picker";
    const directionLabel = direction === "from" ? "Source token" : "Destination token";
    const triggerLabel = selectedRoute && selectedToken ? `${directionLabel}: ${selectedToken.asset} on ${selectedRoute.display_name}` : `${directionLabel}: not selected`;
    const triggerClassName = "py-1.5 px-2 active:animate-press-down";

    return (
        <div className={clsx("flex flex-col self-end relative items-center", className)}>
            {onTriggerClick ? (
                <div className="rounded-2xl flex items-center relative w-full z-10 self-end">
                    <button
                        type="button"
                        onClick={onTriggerClick}
                        data-attr={triggerDataAttr}
                        aria-label={triggerLabel}
                        className={clsx("rounded-2xl focus-peer:ring-primary focus-peer:border-secondary-400 focus-peer:border focus-peer:ring-1 focus:outline-none disabled:cursor-not-allowed relative grow flex items-center text-left justify-bottom w-full px-2 pr-0 bg-secondary-300 hover:bg-secondary-200 font-semibold", triggerClassName)}
                    >
                        <SelectedRouteDisplay route={selectedRoute} token={selectedToken} placeholder="Select token" />
                    </button>
                </div>
            ) : (
                <Selector>
                    <SelectorTrigger data-attr={triggerDataAttr} aria-label={triggerLabel} disabled={false} className={triggerClassName}>
                        <SelectedRouteDisplay route={selectedRoute} token={selectedToken} placeholder="Select token" />
                    </SelectorTrigger>
                    <SelectorContent
                        isLoading={isLoading}
                        searchHint="Search"
                        header={<PickerWalletConnect direction={direction} />}
                        ref={ref}
                    >
                        {({ closeModal }) => (
                            <PickerContent
                                routes={allRoutes}
                                exchanges={exchanges}
                                onSelectExchange={handleSelectExchange}
                                direction={direction}
                                oppositeNetwork={direction === 'to' ? values.from?.name : values.to?.name}
                                onSelect={handleSelect}
                                closeModal={closeModal}
                                selectedRoute={selectedRoute?.name}
                                selectedToken={selectedToken?.symbol}
                            />
                        )}
                    </SelectorContent>
                </Selector>
            )}
            {
                showBalance &&
                <Balance values={values} direction={direction} minAllowedAmount={minAllowedAmount} maxAllowedAmount={maxAllowedAmount} quoteTokenPrices={quoteTokenPrices ?? quote} />
            }
        </div>
    )
};

/** Exchanges can only fund a manual transfer, and a partner-locked source leaves nothing to pick. */
function useSourceExchanges(direction: SwapDirection) {
    const { sourceExchanges } = useSettingsState()
    const { lockFrom, lockFromAsset, hideDepositMethod, depositMethod } = useInitialSettings()
    const unavailable = direction === 'to' || lockFrom || lockFromAsset || (hideDepositMethod && depositMethod === 'wallet')

    return useMemo(
        () => unavailable ? undefined : [...(sourceExchanges ?? [])].sort((a, b) => a.display_name.localeCompare(b.display_name)),
        [unavailable, sourceExchanges]
    )
}

type PickerContentProps = {
    routes: NetworkRoute[];
    exchanges?: Exchange[];
    onSelectExchange: (exchange: Exchange) => void;
    direction: SwapDirection;
    oppositeNetwork: string | undefined;
    onSelect: (route: NetworkRoute, token: Token) => Promise<void>;
    closeModal: () => void;
    selectedRoute: string | undefined;
    selectedToken: string | undefined;
}

const PickerContent: FC<PickerContentProps> = ({ routes, exchanges, onSelectExchange, direction, oppositeNetwork, onSelect, closeModal, selectedRoute, selectedToken }) => {
    const [searchQuery, setSearchQuery] = useState("")
    const deferredSearchQuery = useDeferredValue(searchQuery)
    const { wallets } = useWallet()
    const { suggestionsLimit } = useSuggestionsLimit({ hasWallet: wallets.length > 0 });
    const rowElements = useRouteElements({ routes, exchanges, direction, oppositeNetwork, search: deferredSearchQuery, suggestionsLimit })

    return (
        <Content
            onSelect={(route, token) => { onSelect(route, token); closeModal(); }}
            onSelectExchange={(exchange) => { onSelectExchange(exchange); closeModal(); }}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            resultsQuery={deferredSearchQuery}
            rowElements={rowElements}
            direction={direction}
            selectedRoute={selectedRoute}
            selectedToken={selectedToken}
        />
    )
}

export default RoutePicker
