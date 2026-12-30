import { useMemo } from "react";
import useSWR from "swr";
import type { ApiResponse, Network, Token } from "@layerswap/widget-types";
import LayerSwapApiClient from "@/lib/apiClients/layerSwapApiClient";
import type { Exchange } from "@/Models/Exchange";

type ExchangeNetwork = { network: Network; token: Token };
type Params = { exchange: Exchange | undefined; destinationNetwork: string | undefined; destinationToken: string | undefined };

/** Networks an exchange can withdraw on for a destination. Undefined until they are known. */
export default function useExchangeNetworks({ exchange, destinationNetwork, destinationToken }: Params) {
    const url = exchange && destinationNetwork && destinationToken
        ? `/exchange_withdrawal_networks?${new URLSearchParams({
            source_exchange: exchange.name,
            destination_network: destinationNetwork,
            destination_token: destinationToken,
        })}`
        : null;
    const apiClient = useMemo(() => new LayerSwapApiClient(), []);
    const { data, isLoading } = useSWR<ApiResponse<ExchangeNetwork[]>>(url, apiClient.fetcher, { dedupingInterval: 10000, revalidateIfStale: false });

    return { networks: data?.data, isLoading };
}

export function exchangeSupports(networks: ExchangeNetwork[], network: string | undefined, token: string | undefined) {
    return networks.some(n => n.network.name === network && n.token.symbol === token);
}
