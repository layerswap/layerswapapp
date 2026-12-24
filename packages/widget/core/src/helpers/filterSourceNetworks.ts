import { type AvailableSourceNetworkTypes, type NetworkRoute } from '@layerswap/widget-types';
import { WalletConnectionProvider } from "@layerswap/wallet-core/types"


export function filterSourceNetworks(sourceRoutes: NetworkRoute[], walletProviders: WalletConnectionProvider[]): AvailableSourceNetworkTypes {

    const networkTypesAggregation = sourceRoutes.reduce((acc, route) => {
        if (!acc[route.type]) {
            acc[route.type] = [];
        }
        acc[route.type].push(route);
        return acc;
    }, {} as Record<string, NetworkRoute[]>)

    const allNetworkTypes = Object.keys(networkTypesAggregation)

    const availableNetworkTypes = allNetworkTypes.filter(networkType => {
        return networkTypesAggregation[networkType].some(route => route?.deposit_methods?.includes("deposit_address") ||
            walletProviders.some(provider => provider.withdrawalSupportedNetworks.includes(route.name))
        )
    })

    if (availableNetworkTypes.length === allNetworkTypes.length) {
        return {
            all: true,
        }
    }

    return {
        all: false,
        networks: availableNetworkTypes
    }
}