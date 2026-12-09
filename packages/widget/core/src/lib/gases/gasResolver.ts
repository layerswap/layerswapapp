
import { GasProps } from "@layerswap/widget-types";
import { GasProvider } from "@layerswap/widget-types";
import { walletErrorCodeFromChain } from '@layerswap/wallet-core/errors';
import { widgetTelemetry } from '../widgetTelemetry';

export class GasResolver {
    private providers: GasProvider[];

    constructor(providers?: GasProvider[]) {
        this.providers = providers || [];
    }

    getGas(args: GasProps) {
        const { network, token } = args
        const provider = this.providers.find(p => p.supportsNetwork(network));
        if (!provider) return;

        const finishTelemetry = widgetTelemetry.beginOperation('gas_estimation', { network: network.name, token: token?.symbol })
        const fail = (error: unknown): never => {
            const code = walletErrorCodeFromChain(error)
            const status = (error as { response?: { status?: number } } | null)?.response?.status
            finishTelemetry('failed', {
                error_code: code && /^(?:STARKNET_SENDER_MISMATCH|-?\d{1,10})$/.test(code) ? code : undefined,
                http_status: typeof status === 'number' && Number.isInteger(status) && status >= 100 && status < 600 ? status : undefined,
            })
            throw error
        }
        try {
            return provider.getGas(args).then(result => {
                finishTelemetry(result ? 'succeeded' : 'unavailable')
                return result
            }, fail)
        } catch (error) {
            return fail(error)
        }
    }
}
