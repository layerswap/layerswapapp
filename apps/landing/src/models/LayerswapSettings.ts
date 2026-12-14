import { NetworkWithTokens, NetworkRoute } from "./Network";
import { Exchange } from "./Exchange";

export class LayerswapSettings {
    sourceExchanges?: Exchange[];
    destinationExchanges?: Exchange[];
    networks: NetworkWithTokens[];
    sourceRoutes?: NetworkRoute[];
    destinationRoutes?: NetworkRoute[];
};