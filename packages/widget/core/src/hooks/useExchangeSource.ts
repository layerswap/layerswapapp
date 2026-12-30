import { useEffect } from "react";
import { useFormikContext } from "formik";
import type { SwapFormValues } from "@/components/Pages/Swap/Form/SwapFormValues";
import { useSettingsState } from "@/context/settings";
import useExchangeNetworks, { exchangeSupports } from "./useExchangeNetworks";

/** Keeps the source on a network the selected exchange can withdraw on. Returns true while it isn't. */
export default function useExchangeSource() {
    const { values, setValues } = useFormikContext<SwapFormValues>();
    const { sourceRoutes } = useSettingsState();
    const { fromExchange, from, fromAsset, to, toAsset } = values;
    const { networks, isLoading } = useExchangeNetworks({ exchange: fromExchange, destinationNetwork: to?.name, destinationToken: toAsset?.symbol });
    const mismatched = !!networks?.length && !exchangeSupports(networks, from?.name, fromAsset?.symbol);

    useEffect(() => {
        if (!mismatched) return;
        for (const { network, token } of networks) {
            const route = sourceRoutes.find(r => r.name === network.name && r.deposit_methods?.includes('deposit_address'));
            const routeToken = route?.tokens.find(t => t.symbol === token.symbol && t.status === 'active');
            if (!routeToken) continue;
            setValues(current => ({ ...current, from: route, fromAsset: routeToken, amount: routeToken.symbol === current.fromAsset?.symbol ? current.amount : '' }), true);
            return;
        }
    }, [mismatched, networks, sourceRoutes, setValues]);

    return isLoading || mismatched;
}
