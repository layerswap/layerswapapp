import { useEffect } from 'react'
import { useWalletProvidersRegistry } from '@layerswap/wallet-core'
import { getWalletSessionAttributes } from '../lib/telemetry-wallet-context'
import { setWalletContext } from '../lib/telemetry'
import { observeWalletContext } from '../lib/telemetry-session-context'

/** Must be mounted beneath LayerswapProvider's wallet registry. Renders no UI. */
export default function TelemetryWalletContext() {
    const registry = useWalletProvidersRegistry()
    useEffect(() => observeWalletContext(
        registry,
        snapshots => setWalletContext(getWalletSessionAttributes(snapshots)),
        () => setWalletContext(getWalletSessionAttributes([])),
    ), [registry])
    return null
}
