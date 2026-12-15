import { createTelemetry } from '@layerswap/telemetry/browser'
import { explorerVersion } from './apiClient'

export const telemetry = createTelemetry({
    app: 'layerswap-explorer',
    environment: explorerVersion === 'sandbox' ? 'testnet' : 'mainnet',
})
