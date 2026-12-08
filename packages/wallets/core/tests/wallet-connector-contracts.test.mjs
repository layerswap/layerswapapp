import assert from 'node:assert/strict'
import test from 'node:test'

import {
    isWalletConnectRegistryConnector,
} from '../dist/esm/lib/walletConnect/connectorSource.js'
import {
    createRegistryConnector,
} from '../dist/esm/lib/walletConnect/createRegistryConnector.js'
import {
    getProvidersForWalletConnectNetworkType,
} from '../dist/esm/lib/walletConnect/providerCapabilities.js'
import {
    resolveChainConnectors,
} from '../dist/esm/hooks/useConnectors.js'
import {
    chainsForNamespace,
} from '../dist/esm/lib/walletConnect/api.js'
import {
    chainsToNetworkTypes,
} from '../dist/esm/lib/walletConnect/types.js'
import { defaultWalletConnectChainRegistry } from '../dist/esm/lib/walletConnect/chainRegistry.js'
import { providersForChains } from '../dist/esm/lib/networks.js'

defaultWalletConnectChainRegistry.register({ namespace: 'eip155', networkType: 'evm', explorerChainIds: ['eip155:1'] })
defaultWalletConnectChainRegistry.register({ namespace: 'solana', networkType: 'solana', explorerChainIds: ['solana:mainnet'] })
defaultWalletConnectChainRegistry.register({ namespace: 'stellar', networkType: 'stellar', explorerChainIds: ['stellar:pubnet', 'stellar:testnet'] })
const registryWallet = {
    walletConnectProjectId: 'test-project',
    id: 'rainbow',
    name: 'Rainbow',
    icon: 'https://example.com/rainbow.png',
    mobile: {
        native: 'rainbow://',
        universal: 'https://rnbwapp.com',
    },
    chains: ['eip155:1', 'solana:mainnet'],
    hasBrowserExtension: true,
    installUrl: 'https://rainbow.me',
    isMobileSupported: true,
    order: 1,
}

test('connector composition preserves configured transport and synthesizes registry variants', () => {
    const configuredConnector = {
        id: 'rainbow-configured',
        name: 'Rainbow',
        providerName: 'EVM',
        type: 'walletConnect',
        source: 'configured',
        networkTypes: ['evm'],
        mobile: registryWallet.mobile,
    }
    const registryConnector = createRegistryConnector(registryWallet, false, 'EVM')
    assert.equal(isWalletConnectRegistryConnector(configuredConnector), false)
    assert.equal(isWalletConnectRegistryConnector(registryConnector), true)
    assert.equal(isWalletConnectRegistryConnector({ ...registryConnector, type: 'injected' }), false)
    const providers = [
        {
            id: 'evm-provider',
            name: 'EVM',
            capabilities: {
                walletConnectRegistry: {
                    networkTypes: ['evm'],
                },
            },
        },
        {
            id: 'solana-provider',
            name: 'Solana',
            capabilities: {
                walletConnectRegistry: {
                    networkTypes: ['solana'],
                },
            },
        },
    ]

    const variants = resolveChainConnectors(
        [configuredConnector, registryConnector],
        providers,
        false,
    ).get('rainbow')

    assert.equal(variants?.length, 2)
    assert.equal(variants?.[0], configuredConnector)
    assert.equal(variants?.[0]?.source, 'configured')
    assert.equal(variants?.[1]?.providerName, 'Solana')
    assert.equal(variants?.[1]?.source, 'registry')
    assert.equal(variants?.[1]?.type, 'walletConnect')
    assert.equal(variants?.[1]?.isLoadable, false)
})

test('provider capability matching does not depend on provider id', () => {
    const providers = [
        {
            id: 'custom-multichain-provider',
            name: 'Custom Multichain',
            capabilities: {
                walletConnectRegistry: {
                    networkTypes: ['evm', 'solana'],
                },
            },
        },
        {
            id: 'evm',
            name: 'Legacy ID Only',
        },
        {
            id: 'solana',
            name: 'Solana',
            capabilities: {
                walletConnectRegistry: {
                    networkTypes: ['solana'],
                },
            },
        },
    ]

    assert.deepEqual(
        getProvidersForWalletConnectNetworkType(providers, 'evm').map(provider => provider.name),
        ['Custom Multichain'],
    )
    assert.deepEqual(
        getProvidersForWalletConnectNetworkType(providers, 'solana').map(provider => provider.name),
        ['Custom Multichain', 'Solana'],
    )
})

test('maps Stellar WalletConnect chains into registry capabilities', () => {
    assert.equal(chainsForNamespace('stellar'), 'stellar:pubnet,stellar:testnet')
    assert.deepEqual(
        chainsToNetworkTypes(['stellar:pubnet', 'stellar:testnet']),
        ['stellar'],
    )
})

test('providers that need a missing chain type are left out', () => {
    const evm = { id: 'evm', requiresNetworkTypes: ['evm'] }
    const ownConfig = { id: 'evm' }
    const solana = { id: 'solana' }
    const solanaOnly = [{ name: 'SOLANA_MAINNET', type: 'solana' }]
    assert.deepEqual(providersForChains([evm, solana], solanaOnly), [solana])
    assert.deepEqual(providersForChains([ownConfig, solana], solanaOnly), [ownConfig, solana])
    assert.deepEqual(providersForChains([evm], [{ name: 'ETHEREUM_MAINNET', type: 'evm' }]), [evm])
})

test('lazy providers are kept only when their declared chain types match', () => {
    const loadProvider = async () => {}
    const evm = { id: 'evm', supportedNetworkTypes: ['evm'], loadProvider }
    const solana = { id: 'solana', supportedNetworkTypes: ['solana'], loadProvider }
    const connectorOnly = { id: 'connector-only', loadProvider }
    const chains = [{ name: 'ETHEREUM_MAINNET', type: 'evm' }]

    assert.deepEqual(providersForChains([evm, solana, connectorOnly], chains), [evm, connectorOnly])
})
