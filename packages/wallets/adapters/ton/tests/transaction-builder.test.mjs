import assert from 'node:assert/strict'
import test from 'node:test'
import { registerHooks } from 'node:module'
import { Cell } from '@ton/ton'

const hooks = registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier === '../client' && context.parentURL?.endsWith('/transactionBuilder.js')) {
            return {
                url: 'data:text/javascript,export const createTonClient = () => ({open: () => ({getWalletAddress: address => address})})',
                shortCircuit: true,
            }
        }
        return nextResolve(specifier, context)
    },
})
const { transactionBuilder } = await import('../dist/esm/transferProvider/transactionBuilder.js')
hooks.deregister()

const address = '0:' + '12'.repeat(32)
const units = 9007199254740993n

test('native TON transfers send exact nanoTON as a decimal string', async () => {
    const { messages: [message] } = await transactionBuilder(units, {}, address, address, '{"comment":"memo"}')
    assert.equal(message.amount, units.toString())
})
