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
