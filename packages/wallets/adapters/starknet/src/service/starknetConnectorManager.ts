import type { Wallet } from '@layerswap/widget-types'
import type { Connector } from '@starknet-react/core'
import { useStarknetStore, type StarknetConnectorSnapshot } from './starknetStore'

export type StarknetConnection = { wallet: Wallet; unsubscribe: () => void }

class StarknetConnectorManager {
    private readonly _subscriptions = new Map<string, () => void>()
    private _consumers = 0
    private _connectors: Connector[] = []

    register(connectors: Connector[]): void {
        this._connectors = connectors
        const snapshots: StarknetConnectorSnapshot[] = connectors.map(c => ({
            id: c.id,
            name: c.name,
            icon: typeof c.icon === 'string' ? c.icon : (c.icon?.dark || ''),
        }))
        useStarknetStore.getState()._setConnectors(snapshots)
    }

    getConnectors(): readonly Connector[] {
        return this._connectors
    }

    getConnector(id: string): Connector | undefined {
        return this._connectors.find(c => c.id === id)
    }

    // The connector list and wallet store are shared by every mounted widget.
    retain(): () => void {
        this._consumers++
        return () => {
            if (--this._consumers === 0) this.clearConnections()
        }
    }

    acceptConnection(id: string, connection: StarknetConnection): void {
        this.forgetConnection(id)
        this._subscriptions.set(id, connection.unsubscribe)
        useStarknetStore.getState().connectWallet(connection.wallet)
    }

    forgetConnection(id: string): void {
        this._subscriptions.get(id)?.()
        this._subscriptions.delete(id)
    }

    private clearConnections(): void {
        if (!this._subscriptions.size) return
        for (const unsubscribe of this._subscriptions.values()) unsubscribe()
        this._subscriptions.clear()
        // A later mount rehydrates persisted selections with fresh listeners.
        useStarknetStore.setState({ connectedWallets: [] })
    }

    async disconnectAll(): Promise<void> {
        for (const connector of this._connectors) {
            try {
                if (typeof (connector as any).available === 'function' && !(connector as any).available()) continue
                await connector.disconnect()
            } catch { /* swallow */ }
        }
    }

    dispose(): void {
        this.clearConnections()
        this._connectors = []
    }
}

export const starknetConnectorManager = new StarknetConnectorManager()
