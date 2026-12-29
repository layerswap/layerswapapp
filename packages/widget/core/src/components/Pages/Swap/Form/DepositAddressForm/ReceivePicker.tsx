import { FC, useMemo } from "react";
import { NetworkRoute, Token } from "@layerswap/widget-types";
import { Selector, SelectorContent, SelectorTrigger } from "@/components/Select/Selector/Index";
import { SelectedRouteDisplay } from "@/components/Input/RoutePicker/Routes";
import { TokenGroupedContent } from "@/components/Input/RoutePicker/TokenGroupedContent";
import { useHydrateSwapRouteHistory } from "@/stores/swapRouteHistoryStore";

type ReceivePickerProps = {
    selectedDestination: { network: NetworkRoute; token: Token } | null;
    onDestinationChange: (network: NetworkRoute, token: Token) => void;
    /** The integrator's configured network and tokens. */
    routes: NetworkRoute[];
}

const ReceivePicker: FC<ReceivePickerProps> = ({
    selectedDestination,
    onDestinationChange,
    routes,
}) => {
    useHydrateSwapRouteHistory();

    const availableRoutes = useMemo(() => routes
        .map(route => ({ ...route, tokens: route.tokens?.filter(t => t.status === 'active') ?? [] }))
        .filter(route => route.tokens.length > 0), [routes]);

    const hasMultipleOptions = availableRoutes.length > 1 || availableRoutes.some(r => r.tokens.length > 1);

    return (
        <div className="flex items-center gap-2">
            <span className="w-24 shrink-0 text-sm text-secondary-text tracking-wide">Receive</span>
            <div className="flex-1 min-w-0">
                <Selector>
                    <SelectorTrigger disabled={!hasMultipleOptions} className="bg-secondary-500 hover:bg-secondary-400/70 rounded-xl px-3.5 py-3 transition-colors">
                        <SelectedRouteDisplay
                            route={selectedDestination?.network}
                            token={selectedDestination?.token}
                            placeholder="Select destination"
                        />
                    </SelectorTrigger>
                    <SelectorContent isLoading={false}>
                        {({ closeModal }) => (
                            <TokenGroupedContent
                                routes={availableRoutes}
                                onSelect={(r, t) => { onDestinationChange(r, t); closeModal(); }}
                                direction="to"
                                selectedRoute={selectedDestination?.network.name}
                                selectedToken={selectedDestination?.token.symbol}
                                hideTokenSwitch
                                hideBalances
                            />
                        )}
                    </SelectorContent>
                </Selector>
            </div>
        </div>
    );
};

export default ReceivePicker;
