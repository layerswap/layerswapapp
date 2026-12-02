import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { registerHooks } from 'node:module'
import { extname } from 'node:path'

const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith('.') && !extname(specifier)) {
            const extension = context.parentURL?.includes('/src/') ? '.ts' : '.js'
            try { return nextResolve(`${specifier}${extension}`, context) } catch { return nextResolve(`${specifier}/index${extension}`, context) }
        }
        return nextResolve(specifier, context)
    },
})
after(() => hooks.deregister())

const { SvmConnectionService } = await import('../src/service/SvmConnectionService.ts')

test('Eclipse and SOON accept only their wallets, matched by wallet identity', () => {
    const service = new SvmConnectionService()
    service.setNetworks([
        { name: 'SOON_MAINNET', type: 'solana' },
        { name: 'ECLIPSE_MAINNET', type: 'solana' },
    ])
    assert.equal(service.isNotAvailableCondition('okx-wallet', 'SOON_MAINNET', 'withdrawal'), false)
    assert.equal(service.isNotAvailableCondition('OKX Wallet', 'SOON_MAINNET', 'withdrawal'), false)
    assert.equal(service.isNotAvailableCondition('Backpack', 'ECLIPSE_MAINNET', 'withdrawal'), false)
    assert.equal(service.isNotAvailableCondition('Phantom', 'ECLIPSE_MAINNET', 'withdrawal'), true)
})
