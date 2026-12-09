import type { Wallet } from '@layerswap/widget-types'
import type { Connector } from '@starknet-react/core'
import { useStarknetStore, type StarknetConnectorSnapshot } from './starknetStore'

export type StarknetConnection = { wallet: Wallet; unsubscribe: () => void }

class StarknetConnectorManager {
    private readonly _connections = new Map<string, StarknetConnection>()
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
        this._connections.set(id, connection)
        useStarknetStore.getState().connectWallet(connection.wallet)
    }

    forgetConnection(id: string): void {
        this._connections.get(id)?.unsubscribe()
        this._connections.delete(id)
    }

    private clearConnections(): void {
        if (!this._connections.size) return
        for (const connection of this._connections.values()) connection.unsubscribe()
        this._connections.clear()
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
