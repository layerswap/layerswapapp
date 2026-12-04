import assert from 'node:assert/strict'
import test from 'node:test'
import './esm.mjs'

const { fromViemChain } = await import('../dist/esm/connect/chains.js')

const base = {
    id: 42161,
    name: 'Arbitrum One',
    nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
    rpcUrls: { default: { http: ['https://arb1.example', 'https://arb2.example'] } },
    blockExplorers: { default: { url: 'https://arbiscan.io/' } },
}

test('fromViemChain maps a viem chain to the shared network shape', () => {
    const chain = fromViemChain(base, { logo: 'https://logo.example/arb.png' })
    assert.deepEqual(chain, {
        name: 'ARBITRUM_ONE_MAINNET',
        display_name: 'Arbitrum One',
        logo: 'https://logo.example/arb.png',
        chain_id: '42161',
        type: 'evm',
        node_url: 'https://arb1.example',
        nodes: ['https://arb1.example', 'https://arb2.example'],
        transaction_explorer_template: 'https://arbiscan.io/tx/{0}',
        account_explorer_template: 'https://arbiscan.io/address/{0}',
        token: { symbol: 'ETH', asset: 'ETH', contract: null, decimals: 18 },
    })
})

test('fromViemChain keeps an explicit name and marks testnets', () => {
    assert.equal(fromViemChain(base, { name: 'ARBITRUM_MAINNET' }).name, 'ARBITRUM_MAINNET')
    assert.equal(fromViemChain({ ...base, name: 'Arbitrum Sepolia', testnet: true }).name, 'ARBITRUM_SEPOLIA_TESTNET')
    assert.equal(fromViemChain({ ...base, blockExplorers: undefined }).transaction_explorer_template, '')
})

test('providers that need a missing chain type are left out', async () => {
    const { providersForChains } = await import('../dist/esm/connect/chains.js')
    const evm = { id: 'evm', requiresNetworkTypes: ['evm'] }
    const ownConfig = { id: 'evm' }
    const solana = { id: 'solana' }
    const solanaOnly = [{ name: 'SOLANA_MAINNET', type: 'solana' }]
    assert.deepEqual(providersForChains([evm, solana], solanaOnly), [solana])
    assert.deepEqual(providersForChains([ownConfig, solana], solanaOnly), [ownConfig, solana])
    assert.deepEqual(providersForChains([evm], [{ name: 'ETHEREUM_MAINNET', type: 'evm' }]), [evm])
})

test('lazy providers are kept only when their declared chain types match', async () => {
    const { providersForChains } = await import('../dist/esm/connect/chains.js')
    const loadProvider = async () => {}
    const evm = { id: 'evm', supportedNetworkTypes: ['evm'], loadProvider }
    const solana = { id: 'solana', supportedNetworkTypes: ['solana'], loadProvider }
    const connectorOnly = { id: 'connector-only', loadProvider }
    const chains = [{ name: 'ETHEREUM_MAINNET', type: 'evm' }]

    assert.deepEqual(providersForChains([evm, solana, connectorOnly], chains), [evm, connectorOnly])
})
