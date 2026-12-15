import { createTelemetry } from '../../../packages/telemetry/dist/browser'
import { flattenContext } from './telemetry-sanitizer'
import { getBridgeApiVersion } from './apiConfig'
import { createSwapContextWriter, updateSessionContext } from './telemetry-session-context'

const telemetry = createTelemetry({
    app: 'layerswap-frontend',
    environment: getBridgeApiVersion(),
    localLogging: true,
    excludePath: pathname => /(?:^|\/)timeline\/?$/.test(pathname),
})

export const { initTelemetry, captureEvent, captureException, captureMeasurement, setTelemetryView } = telemetry

const writeSwapContext = createSwapContextWriter(telemetry)

export function setSwapContext(attributes: Record<string, unknown>, options: { replaceAttributes?: boolean } = {}): boolean {
    if (!initTelemetry()) return false
    try { return writeSwapContext(flattenContext(attributes), options.replaceAttributes) }
    catch { return false }
}

export function setWalletContext(attributes: Record<string, string>): boolean {
    if (!initTelemetry()) return false
    try { return updateSessionContext(telemetry, 'wallet', flattenContext(attributes)) }
    catch { return false }
}
