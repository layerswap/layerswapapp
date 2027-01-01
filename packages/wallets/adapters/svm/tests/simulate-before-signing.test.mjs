import assert from 'node:assert/strict'
import test from 'node:test'
import { Keypair, SystemProgram, Transaction, PublicKey } from '@solana/web3.js'
import { simulateBeforeSigning } from '../src/transferProvider/simulateBeforeSigning.ts'

const payer = Keypair.generate().publicKey
const transaction = new Transaction({ feePayer: payer, recentBlockhash: PublicKey.default.toBase58() })
    .add(SystemProgram.transfer({ fromPubkey: payer, toPubkey: Keypair.generate().publicKey, lamports: 1 }))

const connection = simulate => ({ simulateTransaction: async (...args) => simulate(...args) })
const result = (err, logs = []) => ({ context: { slot: 1 }, value: { err, logs } })

test('simulates the unsigned transaction on our RPC', async () => {
    let config
    await simulateBeforeSigning(transaction, connection((_tx, c) => { config = c; return result(null) }))

    assert.deepEqual(config, { sigVerify: false, replaceRecentBlockhash: true, commitment: 'confirmed' })
})

test('a transfer the balance cannot cover fails as insufficient funds before signing', async () => {
    const logs = ['Program TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA invoke [1]', 'Program log: Error: insufficient funds']

    await assert.rejects(
        simulateBeforeSigning(transaction, connection(() => result({ InstructionError: [0, { Custom: 1 }] }, logs))),
        { name: 'InsufficientFunds' },
    )
    await assert.rejects(
        simulateBeforeSigning(transaction, connection(() => result('InvalidAccountForFee'))),
        { name: 'InsufficientFunds' },
    )
})

test('other simulation failures report the program error', async () => {
    const logs = ['Program log: Error: owner does not match']

    await assert.rejects(
        simulateBeforeSigning(transaction, connection(() => result({ InstructionError: [0, { Custom: 4 }] }, logs))),
        /owner does not match/,
    )
})

test('an unavailable simulation does not block the transfer', async () => {
    await simulateBeforeSigning(transaction, connection(() => { throw new Error('429 Too Many Requests') }))
})
