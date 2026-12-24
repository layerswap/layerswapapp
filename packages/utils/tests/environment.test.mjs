import assert from 'node:assert/strict'
import test from 'node:test'
import { LAYERSWAP_API_KEYS, resolveApiVersion } from '../dist/esm/environment.js'

test('built-in keys select their network and partner keys follow the configured version', () => {
    assert.equal(resolveApiVersion(LAYERSWAP_API_KEYS.testnet), 'testnet')
    assert.equal(resolveApiVersion(LAYERSWAP_API_KEYS.mainnet, 'testnet'), 'mainnet')
    assert.equal(resolveApiVersion('partner-key'), 'mainnet')
    assert.equal(resolveApiVersion('partner-key', 'testnet'), 'testnet')
    assert.equal(resolveApiVersion('partner-key', 'sandbox'), 'testnet')
    assert.equal(resolveApiVersion('partner-key', 'prod'), 'mainnet')
})
