import assert from 'node:assert/strict'
import { globSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { JSDOM } from 'jsdom'
import ts from 'typescript'
import React, { act, createElement } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { createTranslator, english } from '@layerswap/ui-kit/localization'
import { preferredLocale, saveLocale } from '../i18n/preferences.ts'
import { ru } from '../i18n/ru.ts'
import { formatElapsedHms, formatVerboseHms } from '../../../../packages/widget/core/src/components/utils/formatTime.ts'
import { formatUsdFee, localizeAmount } from '../../../../packages/widget/core/src/components/utils/localizeAmount.ts'
import { getDepositActionDescription, getDepositActionLabel } from '../../../../packages/widget/core/src/helpers/depositActions.ts'
import { gaslessFailureMessage } from '../../../../packages/widget/core/src/helpers/gaslessFailureMessage.ts'

const russian = createTranslator(ru)

test('all literal interface messages have Russian translations', () => {
    const cwd = fileURLToPath(new URL('../../../../', import.meta.url))
    const roots = ['apps/bridge/components', 'apps/bridge/pages', 'packages/ui-kit/src', 'packages/widget/core/src']
    const files = globSync(roots.map(root => `${root}/**/*.{js,jsx,ts,tsx}`), { cwd })
    const missing = []
    for (const path of files) {
        const text = readFileSync(new URL(`../../../../${path}`, import.meta.url), 'utf8')
        if (!text.includes('ui-kit/localization') && !text.includes('lib/localization')) continue
        const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest)
        function visit(node) {
            if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 't') {
                const [message] = node.arguments
                if (message && ts.isStringLiteralLike(message) && !Object.hasOwn(ru, message.text)) {
                    missing.push(`${path} — ${message.text}`)
                }
            }
            ts.forEachChild(node, visit)
        }
        visit(source)
    }
    assert.deepEqual(missing, [])
})

test('Russian translations retain the named placeholders of each English message', () => {
    const names = text => new Set(text.match(/\{\w+\}/g))
    for (const [source, translation] of Object.entries(ru)) {
        assert.ok(translation.trim(), source)
        assert.deepEqual(names(translation), names(source), source)
    }
})

test('quote amounts keep their precision and currency markers when switching separators', () => {
    assert.equal(localizeAmount('1,234,567.00000001', 'ru'), '1\u00a0234\u00a0567,00000001')
    assert.equal(localizeAmount('-$1,222.50', 'ru'), '-$1\u00a0222,50')
    assert.equal(formatUsdFee(0.001, 'ru'), '<$0,01')
    assert.equal(formatUsdFee(0.01, 'en'), '$0.01')
    assert.equal(formatUsdFee(undefined, 'ru'), null)
    assert.equal(localizeAmount('2.50', 'ru'), '2,50')
    assert.equal(localizeAmount('1,234.00', 'en'), '1,234.00')
})

test('wallet actions distinguish spending permission, signing and swap confirmation in Russian', () => {
    for (const step of ['approve', 'approve_permit2']) {
        const action = { step, token: { symbol: 'USDC' } }
        assert.equal(russian(getDepositActionLabel(action)), 'Разрешить списание токенов')
        assert.equal(getDepositActionDescription(action, russian), 'Разрешите списание USDC для этого обмена')
    }
    assert.equal(russian(getDepositActionLabel({ step: 'sign' })), 'Подписать разрешение на обмен')
    assert.equal(russian(getDepositActionLabel({ step: 'publish' })), 'Подтвердить обмен')

    const batch = { type: 'send_calls', calls: [{}, {}] }
    const batchLabel = getDepositActionLabel(batch)
    assert.equal(russian(batchLabel), 'Разрешить списание и обменять')
    assert.equal(russian(`${batchLabel} in your wallet`), 'Разрешите списание и подтвердите обмен в кошельке')
})

test('dynamically generated transfer states and gasless failures have Russian translations', () => {
    for (const subject of ['Transfer', 'Deposit']) {
        for (const status of ['complete', 'failed', 'expired', 'in progress', 'on hold']) {
            const message = `${subject} ${status}`
            assert.ok(Object.hasOwn(ru, message), message)
        }
    }
    for (const status of ['expired', 'insufficient', 'rejected']) {
        const message = gaslessFailureMessage(status)
        assert.ok(Object.hasOwn(ru, message), message)
    }
})

test('message fallback and interpolation preserve provider text and token names', () => {
    assert.equal(russian('Unrecognized provider message'), 'Unrecognized provider message')
    assert.equal(russian('constructor'), 'constructor')
    assert.equal(english('Amount in {asset}', { asset: 'ETH' }), 'Amount in ETH')
    assert.equal(russian('Amount in {asset}', { asset: '$&{asset}' }), 'Сумма в $&{asset}')
    assert.equal(russian('Completed in {duration}', { duration: formatElapsedHms({ hours: 0, minutes: 1, seconds: 12 }, russian) }), 'Завершено за 1 мин 12 с')
    assert.equal(formatVerboseHms({ hours: 0, minutes: 0, seconds: 11 }, russian), '11 с')
    assert.equal(formatVerboseHms({ hours: 1, minutes: 23, seconds: 0 }, english), '1 hour 23 minutes')
})

function setGlobal(context, key, value) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    context.after(() => {
        if (previous) Object.defineProperty(globalThis, key, previous)
        else delete globalThis[key]
    })
}

test('invalid preferences and blocked storage still allow browser detection and English fallback', context => {
    const browser = { language: 'ru-KZ' }
    setGlobal(context, 'navigator', browser)
    setGlobal(context, 'localStorage', {
        getItem: () => 'invalid',
        setItem: () => { throw new Error('Storage blocked') },
    })
    assert.equal(preferredLocale(), 'ru')
    assert.doesNotThrow(() => saveLocale('en'))
    globalThis.localStorage.getItem = () => { throw new Error('Storage blocked') }
    browser.language = 'fr-FR'
    assert.equal(preferredLocale(), 'en')
})

// Exercise the actual app provider and widget picker with the same UI kit instance.
function loadComponents() {
    const { outputFiles } = buildSync({
        stdin: {
            contents: `
                export { default as Provider } from './components/BridgeLocalization'
                export { default as Picker } from '../../packages/widget/core/src/components/Menu/LanguagePicker'
            `,
            resolveDir: fileURLToPath(new URL('../../', import.meta.url)),
        },
        bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', write: false,
    })
    const module = { exports: {} }
    new Function('module', 'require', outputFiles[0].text)(module, createRequire(import.meta.url))
    return module.exports
}

test('hydration respects the saved language and switching preserves the draft', async context => {
    const { Provider, Picker } = loadComponents()
    assert.equal(renderToString(createElement(Picker)), '', 'standalone widget has no language control')
    const app = createElement(Provider, null, createElement(Picker), createElement('input'))
    const html = renderToString(app)
    assert.match(html, /aria-label="Language"/)
    const dom = new JSDOM(`<main>${html}</main>`, { url: 'https://example.com/' })
    const { document, localStorage } = dom.window
    setGlobal(context, 'window', dom.window)
    setGlobal(context, 'document', document)
    setGlobal(context, 'navigator', { language: 'en-US' })
    setGlobal(context, 'localStorage', localStorage)
    setGlobal(context, 'IS_REACT_ACT_ENVIRONMENT', true)
    saveLocale('ru')
    const container = document.querySelector('main')
    const errors = []
    let root
    await act(async () => {
        root = hydrateRoot(container, app, { onRecoverableError: error => errors.push(error) })
    })
    try {
        assert.deepEqual(errors, [])
        assert.equal(document.documentElement.lang, 'ru')
        assert.equal(container.querySelector('[role=group]').getAttribute('aria-label'), 'Язык')
        assert.equal(container.querySelector('[aria-pressed=true]').lang, 'ru')
        container.querySelector('input').value = '0.125'
        await act(async () => container.querySelector('[lang=en]').click())
        assert.equal(document.documentElement.lang, 'en')
        assert.equal(localStorage.getItem('layerswap:locale'), 'en')
        assert.equal(container.querySelector('[aria-pressed=true]').lang, 'en')
        assert.equal(container.querySelector('input').value, '0.125')
    } finally {
        await act(async () => root.unmount())
        dom.window.close()
    }
})
