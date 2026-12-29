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
    assert.deepEqual(links.map(link => link.href), [
        'https://www.bitpont.com/swap/base/eth/usdc/',
        'https://www.bitpont.com/bridge/solana/usdc/base/usdc/',
    ])
    for (const link of links) {
        assert.equal(link.target, '_blank')
        assert.equal(link.rel, 'noopener noreferrer')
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
