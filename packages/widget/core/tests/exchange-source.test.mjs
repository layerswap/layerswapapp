import assert from 'node:assert/strict'
import test from 'node:test'
import { createRequire } from 'node:module'
import React, { act, createElement } from 'react'
import { JSDOM } from 'jsdom'
import { loadSource } from './helpers/source.mjs'

const require = createRequire(import.meta.url)
const { window } = new JSDOM('<!doctype html><html><body></body></html>')
Object.assign(globalThis, { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true })
const { createRoot } = await import('react-dom/client')
const { Formik, useFormikContext } = require('formik')

const token = symbol => ({ symbol, status: 'active' })
const route = (name, symbol, deposit_methods = ['deposit_address']) => ({ name, deposit_methods, tokens: [token(symbol)] })
const bitcoin = route('BITCOIN', 'BTC'), base = route('BASE', 'ETH'), walletOnly = route('WALLET_ONLY', 'ETH', ['wallet'])
let networks, form, pending
const { default: useExchangeSource } = loadSource('hooks/useExchangeSource.ts', {
    react: React, formik: require('formik'),
    '@/context/settings': { useSettingsState: () => ({ sourceRoutes: [bitcoin, walletOnly, base] }) },
    './useExchangeNetworks': {
        default: () => ({ networks, isLoading: false }),
        exchangeSupports: (list, network, symbol) => list.some(n => n.network.name === network && n.token.symbol === symbol),
    },
})
function Probe() {
    form = useFormikContext()
    pending = useExchangeSource()
    return null
}

test('an exchange moves the source to a network it can withdraw on, and keeps one that already fits', async () => {
    networks = [walletOnly, base].map(n => ({ network: n, token: n.tokens[0] }))
    const root = createRoot(document.body)
    await act(() => root.render(createElement(Formik, {
        initialValues: { from: bitcoin, fromAsset: bitcoin.tokens[0], amount: '1', fromExchange: { name: 'BINANCE' } }, onSubmit() {},
    }, createElement(Probe))))
    assert.equal(form.values.from, base)
    assert.equal(form.values.fromAsset, base.tokens[0])
    assert.equal(form.values.amount, '')
    assert.equal(pending, false)
    await act(() => form.setFieldValue('amount', '2'))
    assert.equal(form.values.from, base)
    assert.equal(form.values.amount, '2')
    await act(() => root.unmount())
    window.close()
})
