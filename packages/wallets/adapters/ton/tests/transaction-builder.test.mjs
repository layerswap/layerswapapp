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

test('jetton messages encode exact action units independently of the comment payload and TON commission', async () => {
    for (const data of ['{"amount":9007199254740993,"comment":"memo"}', '{"amount":"1","comment":"memo"}', '{"comment":"memo"}']) {
        const { messages: [message] } = await transactionBuilder(units, { contract: address }, address, address, data)
        assert.equal(message.amount, '45000000')
        const body = Cell.fromBase64(message.payload).beginParse()
        assert.equal(body.skip(96).loadCoins(), units)
        assert.equal(body.loadRef().beginParse().skip(32).loadStringTail(), 'memo')
    }
    await assert.rejects(transactionBuilder(0n, { contract: address }, address, address, '{"amount":123}'), /positive/)
})

test('native TON transfers send exact nanoTON as a decimal string', async () => {
    const { messages: [message] } = await transactionBuilder(units, {}, address, address, '{"comment":"memo"}')
    assert.equal(message.amount, units.toString())
})
