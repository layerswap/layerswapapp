import { useTranslation } from "@layerswap/ui-kit/localization"
import { FC, useMemo } from "react";
import { SearchComponent } from "@layerswap/ui-kit/internal";
import { useSettingsState } from "@/context/settings";
import { SwapDirection } from "@/components/Pages/Swap/Form/SwapFormValues";

type RouteSearchProps = {
    searchQuery: string,
    setSearchQuery: (query: string) => void,
    shouldFocus: boolean,
    direction: SwapDirection;
}

const RouteSearch: FC<RouteSearchProps> = ({ searchQuery, setSearchQuery, shouldFocus, direction }) => {
    const t = useTranslation();
    const { sourceRoutes, destinationRoutes } = useSettingsState();
    const routes = useMemo(() => direction === 'from' ? sourceRoutes : destinationRoutes, [direction, sourceRoutes, destinationRoutes]);

    const animatedPlaceholders = useMemo(() => {
        const shuffled = [...routes].sort(() => Math.random() - 0.5);

        const routeTexts = shuffled
            .filter((route) => route.tokens?.length)
            .map((route) => {
                const token = route.tokens[Math.floor(Math.random() * route.tokens.length)];
                return t("Try \"{asset} {network}\"", { asset: token.asset, network: route.display_name || route.name });
            });
        return [t("Search by token and network"), ...routeTexts];
    }, [routes, t])
    
    return <div>
        <SearchComponent
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            isOpen={shouldFocus}
            animatedPlaceholders={animatedPlaceholders}
        />
    </div>
}

export default RouteSearch
