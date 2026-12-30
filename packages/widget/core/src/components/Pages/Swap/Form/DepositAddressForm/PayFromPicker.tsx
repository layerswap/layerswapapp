import { FC, useMemo } from "react";
import type { Exchange } from "@/Models/Exchange";
import useExchangeNetworks, { exchangeSupports } from "@/hooks/useExchangeNetworks";
import { NetworkRoute, Token } from "@layerswap/widget-types";
import { Selector, SelectorContent, SelectorTrigger } from "@/components/Select/Selector/Index";
import { TokenGroupedContent } from "@/components/Input/RoutePicker/TokenGroupedContent";
import useDepositAddressAvailableRoutes from "@/hooks/useDepositAddressAvailableRoutes";
import { useHydrateSwapRouteHistory } from "@/stores/swapRouteHistoryStore";
import { PayFromTriggerContent, payFromTriggerClassName } from "./PayFromTriggerView";

type PayFromPickerProps = {
    /** Limits the sources to the networks this exchange can withdraw on. */
    exchange?: Exchange;
    selectedSource: { network: NetworkRoute; token: Token } | null;
    onSourceChange: (network: NetworkRoute, token: Token) => void;
    destinationNetwork: string | undefined;
    destinationToken: string | undefined;
    hideDestinationPicker?: boolean;
}

const PayFromPicker: FC<PayFromPickerProps> = ({ exchange, selectedSource, onSourceChange, destinationNetwork, destinationToken, hideDestinationPicker }) => {
    useHydrateSwapRouteHistory();
    const { availableRoutes: depositRoutes } = useDepositAddressAvailableRoutes(destinationNetwork, destinationToken);
    const { networks: exchangeNetworks } = useExchangeNetworks({ exchange, destinationNetwork, destinationToken });
    const availableRoutes = useMemo(() => !exchangeNetworks ? depositRoutes : depositRoutes
        .map(route => ({ ...route, tokens: route.tokens.filter(token => exchangeSupports(exchangeNetworks, route.name, token.symbol)) }))
        .filter(route => route.tokens.length > 0), [depositRoutes, exchangeNetworks]);

    // Disable until the destination resolves a non-empty source list.
    const hasOptions = availableRoutes.length > 0;
    const hasMultipleOptions = availableRoutes.length > 1 || availableRoutes.some(r => r.tokens.length > 1);

    return (
        <div className="flex items-center gap-2">
            {!hideDestinationPicker && <span className="w-24 shrink-0 text-sm text-secondary-text tracking-wide">Send</span>}
            <div className="flex-1 min-w-0">
                <Selector>
                    <SelectorTrigger disabled={!hasOptions || !hasMultipleOptions} className={payFromTriggerClassName(hideDestinationPicker)}>
                        <PayFromTriggerContent exchange={exchange} selectedSource={selectedSource} hasMultipleOptions={hasMultipleOptions} hideDestinationPicker={hideDestinationPicker} />
                    </SelectorTrigger>
                    <SelectorContent isLoading={false}>
                        {({ closeModal }) => (
                            <TokenGroupedContent
                                routes={availableRoutes}
                                onSelect={(r, t) => { onSourceChange(r, t); closeModal(); }}
                                direction="from"
                                selectedRoute={selectedSource?.network.name}
                                selectedToken={selectedSource?.token.symbol}
                                hideTokenSwitch
                                hideBalances
                                hideConnectButton
                            />
                        )}
                    </SelectorContent>
                </Selector>
            </div>
        </div>
    );
};

export default PayFromPicker;
