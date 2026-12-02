import { AppSettings } from '@layerswap/utils'
import {
    bitget,
    createConfig,
    ctrl,
    leather,
    okx,
    onekey,
    reconnect,
    xverse,
    unisat,
    type Config,
    type CreateConnectorFn,
} from '@bigmi/client'
import { bitcoin, createClient, defineChain, http, ChainId } from '@bigmi/core'
import { metamaskPreservingPsbt } from './metamaskConnector'
let _config: Config | null = null
let _configKey: string | null = null

// Connectors whose reconnect opens a wallet popup instead of restoring
// silently — excluded from session restore. Mirrored in the bitcoin
// descriptor's `hasPersistedSession` probe in `@layerswap/wallets`.
const NON_SILENT_CONNECTOR_IDS = ['io.metamask.bitcoin']

async function restoreSilentSessions(config: Config): Promise<void> {
    const silentConnectors = config.connectors.filter(c => !NON_SILENT_CONNECTOR_IDS.includes(c.id))
    await reconnect(config, { connectors: silentConnectors }).catch(() => undefined)
    if (config.state.connections.size > 0) return
    // Nothing restored — clear the stale markers so they don't re-trigger
    // this path on every page load (bigmi never removes them itself).
    await Promise.all([
        config.storage?.removeItem('recentConnectorId'),
        ...NON_SILENT_CONNECTOR_IDS.map(id => config.storage?.removeItem(`${id}.connected`)),
    ]).catch(() => undefined)
}

export function getBitcoinConfig(): Config {
    if (!_config) {
        throw new Error('Bitcoin config requested before BitcoinProvider mounted')
    }
    return _config
}

export function hasBitcoinConfig(): boolean {
    return _config !== null
}

type BitcoinNetworkConfig = {
    id: string
    rpcUrl?: string
}

export function ensureBitcoinConfig(network: BitcoinNetworkConfig | undefined): Config {
    const nextConfigKey = getNetworkConfigKey(network)
    if (_config && _configKey === nextConfigKey) return _config

    const chain = AppSettings.isTestnet()
        ? bitcoinTestnet(network)
        : bitcoin

    const btcChainId = chain.id
    // Note: Phantom was removed because @bigmi/client dropped its Phantom connector in v0.9.
    const connectors: CreateConnectorFn[] = [
        xverse({ chainId: btcChainId }),
        unisat({ chainId: btcChainId }),
        ctrl({ chainId: btcChainId }),
        okx({ chainId: btcChainId }),
        bitget({ chainId: btcChainId }),
        leather({ chainId: btcChainId }),
        onekey({ chainId: btcChainId }),
        metamaskPreservingPsbt({ chainId: btcChainId }),
    ]

    _config = createConfig({
        chains: [chain],
        connectors,
        client({ chain }) {
            return createClient({ chain, transport: http() })
        },
    })
    _configKey = nextConfigKey

    if (typeof window !== 'undefined') {
        restoreSilentSessions(_config).catch(() => { /* swallow */ })
    }

    return _config
}

export function resetBitcoinConfig(): void {
    _config = null
    _configKey = null
}

function getNetworkConfigKey(network: BitcoinNetworkConfig | undefined): string {
    return [
        network?.id ?? 'bitcoin-mainnet',
        network?.rpcUrl ?? '',
    ].join('|')
}

const bitcoinTestnet = (network: BitcoinNetworkConfig | undefined) => defineChain({
    id: ChainId.BITCOIN_TESTNET,
    name: 'Bitcoin Testnet',
    nativeCurrency: { name: 'Bitcoin', symbol: 'BTC', decimals: 8 },
    rpcUrls: {
        default: {
            http: network?.rpcUrl ? [network?.rpcUrl] : [],
        },
    },
    testnet: true,
    blockExplorers: {
        default: {
            name: 'Mempool',
            url: 'https://mempool.space/testnet',
        },
    },
})
