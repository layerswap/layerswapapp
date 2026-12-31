import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import { loadSource } from './helpers/source.mjs'

const { BalanceWarningView } = loadSource('components/Pages/Swap/Withdraw/Presentation/BalanceWarningView.tsx', {
    '@/components/Icons/InfoIcon': { default: () => null },
    '../../Form/SecondaryComponents/validationError/ErrorDisplay': { ErrorDisplay: () => null },
    '../../Form/SecondaryComponents/validationError/constants': { ICON_CLASSES_WARNING: '' },
})

const base = { hasEth: true, chainId: '8453', contract: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913' }
const warning = props => JSDOM.fragment(renderToStaticMarkup(createElement(BalanceWarningView, {
    asset: 'USDC', amount: 0, requiredAmount: 5, network: 'Base',
    refreshButton: createElement('button', null, 'Refresh balance'), ...props,
})))

test('optional USDC funding preserves refresh and opens only the selected network in a separate tab', () => {
    const view = warning({ funding: base })
    assert.equal(view.querySelector('button').textContent, 'Refresh balance')
    assert.equal(view.querySelector('details').hasAttribute('open'), false)
    assert.match(view.querySelector('summary').textContent, /Base via Bitpont/)
    assert.match(view.textContent, /may charge fees/)
    const links = Array.from(view.querySelectorAll('a'))
    assert.equal(links.length, 3)
    for (const link of links) {
        assert.equal(link.target, '_blank')
        assert.equal(link.rel, 'noopener noreferrer')
    }
})

for (const [network, chainId, contract] of [
    ['Base', base.chainId, base.contract],
    ['Arbitrum', '42161', '0xaf88d065e77c8cc2239327c5edb3a432268e5831'],
    ['Optimism', '10', '0x0b2c639c533813f4aa9d7837caf62653d097ff85'],
]) {
    test(`USDC on ${network} opens the matching quote forms without forwarding wallet or order details`, () => {
        const funding = { chainId, contract, hasEth: true, needsGas: false }
        const view = warning({ network, funding })
        const slug = network.toLowerCase()
        const bridge = `https://www.bitpont.com/bridge/solana/usdc/${slug}/usdc/#bridgeTicket`
        const bnb = `https://www.bitpont.com/bridge/evm-56/usdc/${slug}/usdc/#bridgeTicket`
        const links = Array.from(view.querySelectorAll('a'), link => link.href)
        assert.deepEqual(links, [`https://www.bitpont.com/swap/${slug}/eth/usdc/#swap-workspace`, bridge, bnb])
        assert.match(view.textContent, /minimum received/i)
        assert.ok(view.textContent.includes(`your ${network} wallet`))

        const noGas = warning({ network, funding: { ...funding, needsGas: true } })
        assert.deepEqual(Array.from(noGas.querySelectorAll('a'), link => link.href), [bridge, bnb])
    })
}

for (const [network, chainId, gas, contract, bridgedContract] of [
    ['Avalanche', '43114', 'AVAX', '0xB97EF9Ef8734C71904D8002F8b6Bc66Dd9c48a6E', '0xa7d7079b0fead91f3e65f86e8915cb59c1a4c664'],
    ['Polygon', '137', 'POL', '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359', '0x2791bca1f2de4661ed88a30c99a7a9449aa84174'],
]) {
    test(`${network} offers Solana and BNB Smart Chain bridges for native USDC and names the correct gas token`, () => {
        const funding = { chainId, contract, hasEth: true, needsGas: false }
        const bridge = `https://www.bitpont.com/bridge/solana/usdc/${network.toLowerCase()}/usdc/#bridgeTicket`
        const bnb = `https://www.bitpont.com/bridge/evm-56/usdc/${network.toLowerCase()}/usdc/#bridgeTicket`
        const view = warning({ network, funding })
        assert.deepEqual(Array.from(view.querySelectorAll('a'), link => link.href), [bridge, bnb])
        assert.doesNotMatch(view.textContent, /for gas/)

        const noGas = warning({ network, funding: { ...funding, needsGas: true } })
        assert.deepEqual(Array.from(noGas.querySelectorAll('a'), link => link.href), [bridge, bnb])
        assert.ok(noGas.textContent.includes(`${gas} for gas on ${network}`))
        const bridged = warning({ network, funding: { ...funding, contract: bridgedContract } })
        assert.equal(bridged.querySelector('details'), null)
    })
}

test('Unichain offers only an ETH swap and suppresses empty funding options', () => {
    const network = 'Unichain'
    const funding = { chainId: '130', contract: '0x078D782b760474a361dDA0AF3839290B0EF57AD6', hasEth: true, needsGas: false }
    const view = warning({ network, funding })
    assert.deepEqual(Array.from(view.querySelectorAll('a'), link => link.href), [
        'https://www.bitpont.com/swap/unichain/eth/usdc/#swap-workspace',
    ])
    for (const props of [{ hasEth: false }, { needsGas: true }, { contract: base.contract }]) {
        const blocked = warning({ network, funding: { ...funding, ...props } })
        assert.equal(blocked.querySelector('details'), null)
        assert.ok(blocked.querySelector('button'))
    }
})

test('no links by default, while refreshing, or on an unsupported network or token', () => {
    for (const props of [
        {},
        { funding: base, refreshing: true },
        { funding: base, asset: 'ETH' },
        { funding: { ...base, chainId: '84532' } },
        { funding: { ...base, chainId: '1' } },
        { funding: { ...base, contract: null } },
        { funding: { ...base, contract: '0xd9aaec86b65d86f6a7b5b1b0c42ffa531710b6ca' } },
    ]) {
        const view = warning(props)
        assert.equal(view.querySelector('a'), null)
        assert.ok(view.querySelector('button'))
    }
})


test('Ethereum offers Solana and BNB Smart Chain bridges while the ETH swap provider is unverified', () => {
    const funding = { chainId: '1', contract: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', hasEth: true, needsGas: false }
    const view = warning({ network: 'Ethereum', funding })
    assert.deepEqual(Array.from(view.querySelectorAll('a'), link => link.href), [
        'https://www.bitpont.com/bridge/solana/usdc/ethereum/usdc/#bridgeTicket',
        'https://www.bitpont.com/bridge/evm-56/usdc/ethereum/usdc/#bridgeTicket',
    ])
})