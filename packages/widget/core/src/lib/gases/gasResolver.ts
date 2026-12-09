
import { GasProps } from "@layerswap/widget-types";
import { GasProvider } from "@layerswap/widget-types";
import { widgetTelemetry } from '../widgetTelemetry';

export class GasResolver {
    private providers: GasProvider[];

    constructor(providers?: GasProvider[]) {
        this.providers = providers || [];
    }

    getGas(args: GasProps) {
        return this.getFetcher(args)?.()
    }

    getFetcher(args: GasProps, enteredAmount?: string) {
        const provider = this.providers.find(provider => provider.supportsNetwork(args.network))
        if (!provider) return
        const prepared = provider.prepareEstimate ? provider.prepareEstimate(args, enteredAmount) : args
        if (prepared) return () => this.estimate(provider, prepared)
    }

    private estimate(provider: GasProvider, args: GasProps) {
        const { network, token } = args
        const finishTelemetry = widgetTelemetry.beginOperation('gas_estimation', { network: network.name, token: token?.symbol })
        try {
            return provider.getGas(args).then(result => {
                finishTelemetry(result ? 'succeeded' : 'unavailable')
                return result
            }, error => {
                finishTelemetry('failed')
                throw error
            })
        } catch (error) {
            finishTelemetry('failed')
            throw error
        }
    }
}
