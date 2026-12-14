import { NetworkWithTokens, NetworkRoute } from "./Network";
import { Exchange } from "./Exchange";
import { LayerswapSettings } from "./LayerswapSettings";

export class LayerswapAppSettings {
    constructor(settings: LayerswapSettings) {

        this.networks = settings.networks;
        this.sourceExchanges = settings.sourceExchanges || [];

        this.sourceRoutes = settings.sourceRoutes || []
        this.destinationRoutes = settings.destinationRoutes || []
    }

    sourceExchanges: Exchange[]

    networks: NetworkWithTokens[]
    sourceRoutes: NetworkRoute[]
    destinationRoutes: NetworkRoute[]

}
