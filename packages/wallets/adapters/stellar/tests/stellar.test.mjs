import assert from 'node:assert/strict'
import test, { beforeEach } from 'node:test'
import {
    Account,
    Address,
    Asset,
    Keypair,
    Horizon,
    rpc,
    Memo,
    Networks,
    Operation,
    StrKey,
    TransactionBuilder,
    TransactionFailedError,
    encodeMuxedAccount,
    encodeMuxedAccountToAddress,
    nativeToScVal,
    xdr,
} from '@stellar/stellar-sdk'
import { setApiVersion, isValidStellarAddress } from '@layerswap/utils'
import {
    STELLAR_PUBLIC_PASSPHRASE,
    STELLAR_TESTNET_PASSPHRASE,
    resolveStellarAsset,
    resolveStellarNetworkPassphrase,
} from '../dist/esm/stellarNetwork.js'
import {
    getStellarHorizonServer,
    getStellarRpcServer,
} from '../dist/esm/stellarServers.js'
import {
    buildStellarDepositOperation,
    validateStellarOperationXdr,
    validateStellarXdr,
} from '../dist/esm/transferProvider/validateStellarXdr.js'
import {
    createUnfundedStellarBalances,
    resolveStellarBalanceAmount,
} from '../dist/esm/stellarBalances.js'
import {
    STELLAR_APPKIT_WALLET_CONNECT_ID,
    StellarWalletConnectModule,
} from '../dist/esm/service/StellarWalletConnectModule.js'
import { StellarWalletConnectChain } from '../dist/esm/constants.js'
import { StellarConnectionService } from '../dist/esm/service/StellarConnectionService.js'
import { toStellarConnector } from '../dist/esm/service/stellarConnector.js'
import { stellarStore } from '../dist/esm/service/stellarStore.js'
import { stellarKitManager } from '../dist/esm/service/stellarKitManager.js'
import { createStellarConnection } from '../dist/esm/service/createStellarConnection.js'
import { connectModalStore } from '@layerswap/wallet-core'
import { createStellarTransfer } from '../dist/esm/transferProvider/createStellarTransfer.js'
import { toSigningError, toTransferError } from '../dist/esm/transferProvider/toTransferError.js'
import { isUserRejection } from '@layerswap/wallet-core/errors'

beforeEach(() => { setApiVersion('testnet') })

const sourceKey = Keypair.random()
const receiverKey = Keypair.random()
const issuerKey = Keypair.random()
const sourceSequence = '12345'
const swapSequenceNumber = 42
const amountInBaseUnits = '12500000'
const depositoryContract = Address.contract(new Uint8Array(32).fill(7)).toString()

const nativeToken = {
    symbol: 'XLM',
    decimals: 7,
    contract: null,
}
const issuedToken = {
    symbol: 'USDC',
    decimals: 7,
    contract: issuerKey.publicKey(),
}

function depositIdBytes(sequenceNumber) {
    const hex = BigInt(sequenceNumber).toString(16).padStart(64, '0')
    return Uint8Array.from(hex.match(/.{2}/g), byte => Number.parseInt(byte, 16))
}

function contractInvocation(contract, functionName, args) {
    return xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
        new xdr.InvokeContractArgs({
            contractAddress: new Address(contract).toScAddress(),
            functionName,
            args,
        }),
    )
}

function createAuthorization({ depository, tokenContract, args, extraTransfer = false }) {
    const transfer = new xdr.SorobanAuthorizedInvocation({
        function: contractInvocation(tokenContract, 'transfer', [args[0], args[3], args[4]]),
        subInvocations: [],
    })
    const root = new xdr.SorobanAuthorizedInvocation({
        function: contractInvocation(depository, 'deposit', args),
        subInvocations: extraTransfer ? [transfer, transfer] : [transfer],
    })
    return [new xdr.SorobanAuthorizationEntry({
        credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
        rootInvocation: root,
    })]
}

function buildFixture({
    networkPassphrase = Networks.TESTNET,
    token = nativeToken,
    depository = depositoryContract,
    receiver = receiverKey.publicKey(),
    amount = amountInBaseUnits,
    depositId = swapSequenceNumber,
    operationSource,
    secondOperation = false,
    functionName = 'deposit',
    extraAuthorizedTransfer = false,
    validBefore = Math.floor(Date.now() / 1000) + 600,
    memo,
} = {}) {
    const tokenContract = resolveStellarAsset(token).contractId(networkPassphrase)
    const args = [
        new Address(sourceKey.publicKey()).toScVal(),
        nativeToScVal(depositIdBytes(depositId)),
        new Address(tokenContract).toScVal(),
        new Address(receiver).toScVal(),
        nativeToScVal(BigInt(amount), { type: 'i128' }),
    ]
    const auth = createAuthorization({
        depository,
        tokenContract,
        args,
        extraTransfer: extraAuthorizedTransfer,
    })
    const builder = new TransactionBuilder(new Account(sourceKey.publicKey(), sourceSequence), {
        fee: '100',
        networkPassphrase,
    }).addOperation(Operation.invokeContractFunction({
        contract: depository,
        function: functionName,
        args,
        auth,
        source: operationSource ?? sourceKey.publicKey(),
    }))
    if (secondOperation) {
        builder.addOperation(Operation.payment({
            destination: receiver,
            asset: Asset.native(),
            amount: '0.1000000',
        }))
    }
    builder.setTimebounds(0, validBefore)
    let transaction = builder.build()
    if (memo) {
        // The SDK now rejects Soroban memos during construction. Mutate the
        // encoded envelope so our validator still receives malicious input.
        const envelope = transaction.toEnvelope()
        envelope.v1.tx.memo = memo.toXdrObject()
        transaction = TransactionBuilder.fromXdr(envelope, networkPassphrase)
    }
    return {
        transaction,
        networkPassphrase,
        token,
        depository,
        encodedArgs: [
            Buffer.from(depositIdBytes(depositId)).toString('hex'),
            tokenContract,
            receiver,
            amount,
        ],
        amount,
        depositId,
    }
}

function buildDepositOperation(fixture, overrides = {}) {
    return buildStellarDepositOperation({
        networkPassphrase: fixture.networkPassphrase,
        selectedAddress: sourceKey.publicKey(),
        depositoryContract: fixture.depository,
        token: fixture.token,
        amountInBaseUnits: fixture.amount,
        encodedArgs: fixture.encodedArgs,
        swapSequenceNumber: fixture.depositId,
        ...overrides,
    })
}

function validateFixture(fixture, overrides = {}) {
    return validateStellarXdr({
        envelopeXdr: fixture.transaction.toXdr(),
        networkPassphrase: fixture.networkPassphrase,
        selectedAddress: sourceKey.publicKey(),
        depositoryContract: fixture.depository,
        token: fixture.token,
        amountInBaseUnits: fixture.amount,
        encodedArgs: fixture.encodedArgs,
        swapSequenceNumber: fixture.depositId,
        currentAccountSequence: sourceSequence,
        ...overrides,
    })
}

test('validates G- and M-address checksums and rejects C-addresses', () => {
    const raw = new Uint8Array(32).fill(7)
    const gAddress = StrKey.encodeEd25519PublicKey(raw)
    const mAddress = encodeMuxedAccountToAddress(encodeMuxedAccount(gAddress, '42'))
    const cAddress = StrKey.encodeContract(raw)
    const badChecksum = `${gAddress.slice(0, -1)}${gAddress.endsWith('A') ? 'B' : 'A'}`

    assert.equal(isValidStellarAddress(gAddress), true)
    assert.equal(isValidStellarAddress(mAddress), true)
    assert.equal(isValidStellarAddress(badChecksum), false)
    assert.equal(isValidStellarAddress(cAddress), false)
    assert.equal(isValidStellarAddress(`X${gAddress.slice(1)}`), false)
})

test('checks configured environment against chain_id passphrases', () => {
    setApiVersion('mainnet')
    assert.equal(resolveStellarNetworkPassphrase({
        name: 'STELLAR_MAINNET',
        chain_id: STELLAR_PUBLIC_PASSPHRASE,
    }), Networks.PUBLIC)
    setApiVersion('testnet')
    assert.equal(resolveStellarNetworkPassphrase({
        name: 'STELLAR_TESTNET',
        chain_id: STELLAR_TESTNET_PASSPHRASE,
    }), Networks.TESTNET)
    setApiVersion('mainnet')
    assert.throws(() => resolveStellarNetworkPassphrase({
        name: 'STELLAR_MAINNET',
        chain_id: Networks.TESTNET,
    }), /does not match/)
})

test('maps backend token fields to native and issued Stellar assets', () => {
    assert.equal(resolveStellarAsset(nativeToken).isNative(), true)
    const issued = resolveStellarAsset(issuedToken)
    assert.equal(issued.getCode(), 'USDC')
    assert.equal(issued.getIssuer(), issuerKey.publicKey())
    assert.throws(() => resolveStellarAsset({ ...issuedToken, contract: depositoryContract }), /issuer is invalid/)
})

test('builds native and issued-asset deposits from four arguments with the connected wallet as from', () => {
    for (const fixture of [buildFixture(), buildFixture({ networkPassphrase: Networks.PUBLIC, token: issuedToken })]) {
        assert.equal(validateFixture(fixture).source, sourceKey.publicKey())
        const encodedOperation = buildDepositOperation(fixture)
        const operation = Operation.fromXdrObject(encodedOperation)
        assert.equal(operation.source, sourceKey.publicKey())
        assert.equal(operation.func.type, 'hostFunctionTypeInvokeContract')
        const invocation = operation.func.invokeContract
        assert.equal(Address.fromScAddress(invocation.contractAddress).toString(), fixture.depository)
        assert.equal(invocation.functionName.toString(), 'deposit')
        assert.equal(invocation.args.length, 5)
        assert.equal(Address.fromScVal(invocation.args[0]).toString(), sourceKey.publicKey())
        assert.deepEqual(invocation.args.map(arg => arg.toXdr('base64')),
            fixture.transaction.operations[0].func.invokeContract.args.map(arg => arg.toXdr('base64')))
        assert.deepEqual(operation.auth, [])
        const operationParams = {
            networkPassphrase: fixture.networkPassphrase,
            selectedAddress: sourceKey.publicKey(),
            depositoryContract: fixture.depository,
            token: fixture.token,
            amountInBaseUnits: fixture.amount,
            encodedArgs: fixture.encodedArgs,
            swapSequenceNumber: fixture.depositId,
        }
        assert.doesNotThrow(() => validateStellarOperationXdr({
            ...operationParams,
            operationXdr: encodedOperation.toXdr('base64'),
        }))
        const authorized = Operation.invokeContractFunction({
            contract: fixture.depository,
            function: 'deposit',
            source: sourceKey.publicKey(),
            args: invocation.args,
            auth: fixture.transaction.operations[0].auth,
        })
        assert.throws(() => validateStellarOperationXdr({
            ...operationParams,
            operationXdr: authorized.toXdr('base64'),
        }), /must not contain authorization entries/)

        const otherSource = Keypair.random().publicKey()
        const switched = Operation.fromXdrObject(buildDepositOperation(fixture, { selectedAddress: otherSource }))
        assert.equal(switched.source, otherSource)
        assert.equal(Address.fromScVal(switched.func.invokeContract.args[0]).toString(), otherSource)
    }
})

test('prepares, signs and submits a deposit without API call_data or from_address', async t => {
    const fixture = buildFixture()
    const calls = []
    t.mock.method(Horizon.Server.prototype, 'root', async () => ({ network_passphrase: fixture.networkPassphrase }))
    t.mock.method(rpc.Server.prototype, 'getNetwork', async () => ({ passphrase: fixture.networkPassphrase }))
    t.mock.method(Horizon.Server.prototype, 'loadAccount', async address => {
        assert.equal(address, sourceKey.publicKey())
        return new Account(address, sourceSequence)
    })
    t.mock.method(Horizon.Server.prototype, 'fetchBaseFee', async () => 100)
    t.mock.method(rpc.Server.prototype, 'prepareTransaction', async transaction => {
        calls.push('prepare')
        const operation = transaction.operations[0]
        assert.equal(transaction.source, sourceKey.publicKey())
        assert.equal(transaction.sequence, (BigInt(sourceSequence) + 1n).toString())
        assert.equal(operation.source, sourceKey.publicKey())
        assert.deepEqual(operation.auth, [])
        assert.deepEqual(operation.func.invokeContract.args.map(arg => arg.toXdr('base64')),
            fixture.transaction.operations[0].func.invokeContract.args.map(arg => arg.toXdr('base64')))
        return fixture.transaction
    })
    t.mock.method(stellarKitManager, 'revalidate', async (address, passphrase) => {
        calls.push('revalidate')
        assert.equal(address, sourceKey.publicKey())
        assert.equal(passphrase, fixture.networkPassphrase)
    })
    t.mock.method(stellarKitManager, 'signTransaction', async (envelope, passphrase, address) => {
        calls.push('sign')
        assert.equal(address, sourceKey.publicKey())
        const transaction = TransactionBuilder.fromXdr(envelope, passphrase)
        transaction.sign(sourceKey)
        return { signedTxXdr: transaction.toXdr(), signerAddress: address }
    })
    t.mock.method(Horizon.Server.prototype, 'submitTransaction', async transaction => {
        calls.push('submit')
        assert.equal(transaction.signatures.length, 1)
        return { successful: true, hash: 'deposit-hash' }
    })
    const params = {
        selectedWallet: { address: sourceKey.publicKey() },
        depositAddress: fixture.depository,
        network: {
            name: 'STELLAR_TESTNET',
            type: 'stellar',
            chain_id: fixture.networkPassphrase,
            node_url: 'https://deposit-flow.example',
        },
        token: fixture.token,
        amountInBaseUnits: fixture.amount,
        encodedArgs: fixture.encodedArgs,
        sequenceNumber: fixture.depositId,
        callData: '',
    }
    const provider = createStellarTransfer()
    assert.equal(await provider.executeTransfer(params), 'deposit-hash')
    assert.deepEqual(calls, ['prepare', 'revalidate', 'sign', 'submit'])

    calls.length = 0
    const tampered = buildFixture({ receiver: Keypair.random().publicKey() })
    t.mock.method(rpc.Server.prototype, 'prepareTransaction', async () => tampered.transaction)
    await assert.rejects(provider.executeTransfer(params), /encoded_args do not match/)
    assert.deepEqual(calls, [])
})

test('rejects malformed and mismatched deposit components before simulation', () => {
    const fixture = buildFixture()
    const withArg = (index, value) => ({ encodedArgs: fixture.encodedArgs.map((arg, i) => i === index ? value : arg) })
    assert.throws(() => buildDepositOperation(fixture, { encodedArgs: [] }), /exactly four/)
    assert.throws(() => buildDepositOperation(fixture, { encodedArgs: [sourceKey.publicKey(), ...fixture.encodedArgs] }), /exactly four/)
    for (const id of ['2a', 'z'.repeat(64), `0x${fixture.encodedArgs[0]}`]) {
        assert.throws(() => buildDepositOperation(fixture, withArg(0, id)), /32 hex-encoded bytes/)
    }
    assert.throws(() => buildDepositOperation(fixture, withArg(0, '0'.repeat(64))), /ID does not match/)
    assert.throws(() => buildDepositOperation(fixture, withArg(1, sourceKey.publicKey())), /asset contract is invalid/)
    assert.throws(() => buildDepositOperation(fixture, withArg(1, depositoryContract)), /asset does not match/)
    assert.throws(() => buildDepositOperation(fixture, withArg(2, depositoryContract)), /receiver is invalid/)
    for (const amount of ['0', '-1', '1.5', '1e7']) {
        assert.throws(() => buildDepositOperation(fixture, withArg(3, amount)), /amount is invalid/)
    }
    assert.throws(() => buildDepositOperation(fixture, withArg(3, '1')), /amount does not match/)
    assert.throws(() => buildDepositOperation(fixture, withArg(3, (1n << 127n).toString())))
    assert.throws(() => buildDepositOperation(fixture, { selectedAddress: depositoryContract }), /source account is invalid/)
    assert.throws(() => buildDepositOperation(fixture, { depositoryContract: sourceKey.publicKey() }), /must be a C-address/)
})

test('rejects security-sensitive depository XDR mismatches', () => {
    const fixture = buildFixture()
    const otherSource = Keypair.random().publicKey()
    const otherContract = Address.contract(new Uint8Array(32).fill(8)).toString()

    assert.throws(() => validateFixture(fixture, { selectedAddress: otherSource }), /source does not match/)
    assert.throws(() => validateFixture(fixture, { depositoryContract: otherContract }), /contract does not match/)
    assert.throws(() => validateFixture(fixture, { amountInBaseUnits: '1' }), /amount does not match/)
    assert.throws(() => validateFixture(fixture, { token: issuedToken }), /asset does not match/)
    assert.throws(() => validateFixture(fixture, { swapSequenceNumber: 43 }), /ID does not match/)
    assert.throws(() => validateFixture(fixture, {
        encodedArgs: fixture.encodedArgs.map((value, index) => index === 2 ? otherSource : value),
    }), /encoded_args do not match/)
    assert.throws(() => validateFixture(fixture, { currentAccountSequence: '12344' }), error => (
        error.name === 'TransactionExpired' && /stale account sequence/.test(error.message)
    ))

    const sourceOverride = buildFixture({ operationSource: otherSource })
    assert.throws(() => validateFixture(sourceOverride), /operation source does not match/)

    const extraOperation = buildFixture({ secondOperation: true })
    assert.throws(() => validateFixture(extraOperation), /exactly one operation/)

    const wrongFunction = buildFixture({ functionName: 'withdraw' })
    assert.throws(() => validateFixture(wrongFunction), /function must be deposit/)

    const extraAuthorization = buildFixture({ extraAuthorizedTransfer: true })
    assert.throws(() => validateFixture(extraAuthorization), /authorization tree is invalid/)

    const withMemo = buildFixture({ memo: Memo.id('42') })
    assert.throws(() => validateFixture(withMemo), /cannot contain a memo/)

    const expired = buildFixture({ validBefore: Math.floor(Date.now() / 1000) - 1 })
    assert.throws(() => validateFixture(expired), error => error.name === 'TransactionExpired')

    fixture.transaction.sign(sourceKey)
    assert.throws(() => validateFixture(fixture), /must be unsigned/)
})

test('maps spendable Horizon balances like the backend', () => {
    const balances = [
        {
            asset_type: 'native',
            balance: '12.5000000',
            selling_liabilities: '1.0000000',
        },
        {
            asset_type: 'credit_alphanum4',
            asset_code: 'USDC',
            asset_issuer: issuerKey.publicKey(),
            balance: '9.7500000',
            selling_liabilities: '0.2500000',
            is_authorized: true,
        },
    ]
    const reserve = {
        account: { subentry_count: 1, num_sponsoring: 0, num_sponsored: 0 },
        baseReserveInStroops: 5_000_000,
    }
    assert.equal(resolveStellarBalanceAmount(nativeToken, balances, reserve), 10)
    assert.equal(resolveStellarBalanceAmount(issuedToken, balances), 9.5)
    assert.equal(resolveStellarBalanceAmount({ ...issuedToken, symbol: 'EURC' }, balances), 0)
    assert.throws(() => resolveStellarBalanceAmount(issuedToken, [
        { ...balances[1], is_authorized: false },
    ]), /not authorized/)
    assert.throws(() => resolveStellarBalanceAmount(issuedToken, [
        { ...balances[1], is_authorized: undefined },
    ]), /not authorized/)

    const network = {
        name: 'STELLAR_TESTNET',
        tokens: [nativeToken, issuedToken],
        token: nativeToken,
    }
    const unfunded = createUnfundedStellarBalances([nativeToken, issuedToken], network)
    assert.deepEqual(unfunded.map(balance => balance.amount), [0, 0])
    assert.ok(unfunded.every(balance => balance.error === undefined))
})

test('uses verified mainnet endpoints when backend public nodes are unavailable', async t => {
    setApiVersion('mainnet')
    const requests = []
    let passphrase = Networks.TESTNET
    t.mock.method(globalThis, 'fetch', async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init)
        requests.push({ url: request.url, method: request.method })
        if (request.url === 'https://horizon.stellar.org/' && request.method === 'GET') {
            return Response.json({ network_passphrase: passphrase })
        }
        if (request.url === 'https://mainnet.sorobanrpc.com/' && request.method === 'POST') {
            const body = await request.json()
            assert.equal(body.method, 'getNetwork')
            return Response.json({ jsonrpc: '2.0', id: body.id, result: { passphrase, protocolVersion: 27 } })
        }
        assert.fail(`Unexpected Stellar request: ${request.method} ${request.url}`)
    })
    const network = {
        name: 'STELLAR_MAINNET',
        node_url: 'https://horizon.stellar.org',
        nodes: [],
    }

    // A reachable endpoint on the wrong chain must still be rejected.
    await assert.rejects(getStellarHorizonServer(network, Networks.PUBLIC), /No Stellar Horizon endpoint/)
    await assert.rejects(getStellarRpcServer(network, Networks.PUBLIC), /No Stellar RPC endpoint/)

    // Failed verification must not prevent a later successful retry.
    passphrase = Networks.PUBLIC
    const [horizon, rpcServer] = await Promise.all([
        getStellarHorizonServer(network, Networks.PUBLIC),
        getStellarRpcServer(network, Networks.PUBLIC),
    ])
    assert.equal(horizon.serverURL.toString(), 'https://horizon.stellar.org/')
    assert.equal(rpcServer.serverURL.toString(), 'https://mainnet.sorobanrpc.com/')
    assert.deepEqual(requests, [
        { url: 'https://horizon.stellar.org/', method: 'GET' },
        { url: 'https://mainnet.sorobanrpc.com/', method: 'POST' },
        { url: 'https://horizon.stellar.org/', method: 'GET' },
        { url: 'https://mainnet.sorobanrpc.com/', method: 'POST' },
    ])
})

test('discovers Horizon and RPC from the backend network node list', async () => {
    const originalFetch = globalThis.fetch
    const requests = []
    globalThis.fetch = async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init)
        requests.push({ url: request.url, method: request.method })

        if (request.url.startsWith('https://horizon.example') && request.method === 'GET') {
            return Response.json({ network_passphrase: Networks.TESTNET })
        }
        if (request.url.startsWith('https://rpc.example') && request.method === 'POST') {
            const body = await request.json()
            return Response.json({
                jsonrpc: '2.0',
                id: body.id,
                result: {
                    passphrase: Networks.TESTNET,
                    protocolVersion: '23',
                },
            })
        }
        return Response.json({ error: 'wrong endpoint type' }, { status: 404 })
    }

    try {
        const network = {
            name: 'STELLAR_TESTNET',
            node_url: 'https://rpc.example',
            nodes: ['https://rpc.example', 'https://horizon.example'],
        }
        const [horizon, rpcServer] = await Promise.all([
            getStellarHorizonServer(network, Networks.TESTNET),
            getStellarRpcServer(network, Networks.TESTNET),
        ])

        assert.match(horizon.serverURL.toString(), /horizon\.example/)
        assert.match(rpcServer.serverURL.toString(), /rpc\.example/)
        assert.ok(requests.some(request => request.url.startsWith('https://horizon.example') && request.method === 'GET'))
        assert.ok(requests.some(request => request.url.startsWith('https://rpc.example') && request.method === 'POST'))
    } finally {
        globalThis.fetch = originalFetch
    }
})

test('maps web and bridge Stellar wallets without requiring extensions', () => {
    const cases = [
        ['albedo', 'HOT_WALLET', true, { type: 'injected', isLoadable: true, extensionNotFound: false }],
        ['xbull', 'HOT_WALLET', true, { type: 'injected', isLoadable: true, extensionNotFound: false }],
        ['freighter', 'HOT_WALLET', true, { type: 'injected', isLoadable: false }],
        // WalletConnect can be unavailable while SignClient initializes.
        ['wallet_connect', 'BRIDGE_WALLET', false, { type: 'walletConnect', isLoadable: true, hasBrowserExtension: false, extensionNotFound: false }],
    ]
    for (const [id, type, isAvailable, expected] of cases) {
        const connector = toStellarConnector({ id, name: id, type, isAvailable, isPlatformWrapper: false })
        for (const [field, value] of Object.entries(expected)) {
            assert.equal(connector[field], value, id + '.' + field)
        }
    }
})

test('emits the WalletConnect URI and signs Stellar XDR through SignClient', async () => {
    const session = {
        topic: 'stellar-session',
        namespaces: {
            stellar: {
                accounts: [`${StellarWalletConnectChain.Testnet}:${sourceKey.publicKey()}`],
                methods: ['stellar_signXDR'],
                events: [],
            },
        },
    }
    const requests = []
    const proposals = []
    const listeners = new Map()
    const client = {
        session: { values: [] },
        on: (event, listener) => listeners.set(event, listener),
        off: (event) => listeners.delete(event),
        connect: async proposal => {
            proposals.push(proposal)
            return {
                uri: 'wc:stellar-pairing',
                approval: async () => {
                    client.session.values = [session]
                    return session
                },
            }
        },
        request: async request => {
            requests.push(request)
            return { signedXDR: 'signed-stellar-xdr' }
        },
        disconnect: async () => {},
    }
    const walletConnect = new StellarWalletConnectModule({
        projectId: 'project-id',
        name: 'LayerSwap',
        description: 'LayerSwap',
        url: 'https://layerswap.io',
        icons: ['https://layerswap.io/icon.png'],
    }, async () => client)
    const uris = []
    let sessionEnded = false
    walletConnect.onDisplayUri(uri => uris.push(uri))
    walletConnect.onSessionDelete(() => { sessionEnded = true })

    const { address } = await walletConnect.getAddress()
    const signed = await walletConnect.signTransaction('unsigned-stellar-xdr', {
        networkPassphrase: Networks.TESTNET,
        address,
    })

    assert.equal(address, sourceKey.publicKey())
    assert.deepEqual(uris, ['wc:stellar-pairing'])
    assert.deepEqual(proposals[0].requiredNamespaces.stellar.chains, [
        StellarWalletConnectChain.Public,
        StellarWalletConnectChain.Testnet,
    ])
    assert.deepEqual(proposals[0].requiredNamespaces.stellar.methods, ['stellar_signXDR'])
    assert.deepEqual(requests, [{
        topic: 'stellar-session',
        chainId: StellarWalletConnectChain.Testnet,
        request: {
            method: 'stellar_signXDR',
            params: { xdr: 'unsigned-stellar-xdr' },
        },
    }])
    assert.deepEqual(signed, {
        signedTxXdr: 'signed-stellar-xdr',
        signerAddress: sourceKey.publicKey(),
    })
    await assert.rejects(
        walletConnect.signTransaction('unsigned-stellar-xdr', {
            networkPassphrase: Networks.TESTNET,
            address: receiverKey.publicKey(),
        }),
        /selected address/,
    )
    assert.deepEqual(await walletConnect.getConnectedAddress(), { address: sourceKey.publicKey() })
    await walletConnect.getAddress()
    assert.equal(proposals.length, 2)
    listeners.get('session_expire')?.({ topic: 'stellar-session' })
    assert.equal(sessionEnded, true)
    client.session.values = []
    await assert.rejects(walletConnect.getConnectedAddress(), /session expired/)
    assert.equal(proposals.length, 2)
})

test('routes the mobile WalletConnect tile to the kit AppKit module', async () => {
    const bridgeSnapshot = {
        id: 'wallet_connect',
        name: 'WalletConnect',
        type: 'BRIDGE_WALLET',
        isAvailable: true,
        isPlatformWrapper: false,
        icon: 'walletconnect.png',
        url: 'https://walletconnect.com/',
    }
    const appKitSnapshot = { ...bridgeSnapshot, id: STELLAR_APPKIT_WALLET_CONNECT_ID }
    stellarStore.getState().setWallets([bridgeSnapshot, appKitSnapshot])

    const connectedIds = []
    const qrStates = []
    let displayUriSubscriptions = 0
    const manager = {
        onDisplayUri: () => {
            displayUriSubscriptions += 1
            return () => {}
        },
        connect: async walletId => {
            connectedIds.push(walletId)
            return { address: sourceKey.publicKey() }
        },
        disconnect: async () => {},
    }
    const service = new StellarConnectionService(manager)
    const wcTile = {
        id: 'wallet_connect',
        name: 'WalletConnect',
        icon: 'walletconnect.png',
        type: 'walletConnect',
        providerName: 'Stellar',
    }
    service.configure({
        getSelectedConnector: () => wcTile,
        setSelectedConnector: connector => qrStates.push(connector.qr),
        isMobilePlatform: true,
    })

    try {
        assert.deepEqual(
            service.getAvailableConnectors().map(connector => connector.id),
            ['wallet_connect'],
        )

        const connected = await service.connectWallet({ connector: wcTile })

        assert.deepEqual(connectedIds, [STELLAR_APPKIT_WALLET_CONNECT_ID])
        assert.equal(connected.id, STELLAR_APPKIT_WALLET_CONNECT_ID)
        assert.equal(connected.displayName, 'WalletConnect - Stellar')
        assert.deepEqual(qrStates, [])
        assert.equal(displayUriSubscriptions, 0)
    } finally {
        stellarStore.getState().setWallets([])
        stellarStore.getState().setActive(undefined, undefined)
    }
})

test('shows the QR immediately for the desktop WalletConnect tile before the modal store catches up', async () => {
    const bridgeSnapshot = {
        id: 'wallet_connect',
        name: 'WalletConnect',
        type: 'BRIDGE_WALLET',
        isAvailable: true,
        isPlatformWrapper: false,
        icon: 'walletconnect.png',
        url: 'https://walletconnect.com/',
    }
    stellarStore.getState().setWallets([bridgeSnapshot])

    let displayUriListener
    const qrStates = []
    let selectedConnector
    const manager = {
        onDisplayUri: listener => {
            displayUriListener = listener
            return () => { displayUriListener = undefined }
        },
        connect: async walletId => {
            assert.equal(walletId, 'wallet_connect')
            displayUriListener?.('wc:stellar-pairing')
            return { address: sourceKey.publicKey() }
        },
        disconnect: async () => {},
    }
    const service = new StellarConnectionService(manager)
    const wcTile = {
        id: 'wallet_connect',
        name: 'WalletConnect',
        icon: 'walletconnect.png',
        type: 'walletConnect',
        providerName: 'Stellar',
    }
    service.configure({
        // The modal store lags the click: nothing is selected yet when
        // connectWallet starts, so the initial QR-loading set must land
        // unconditionally instead of being skipped by the current-connector guard.
        getSelectedConnector: () => selectedConnector,
        setSelectedConnector: connector => {
            selectedConnector = connector
            qrStates.push(connector.qr)
        },
        isMobilePlatform: false,
    })

    try {
        const connected = await service.connectWallet({ connector: wcTile })

        assert.deepEqual(qrStates, [
            { state: 'loading', value: undefined },
            { state: 'fetched', value: 'wc:stellar-pairing', deepLink: undefined },
        ])
        assert.equal(connected.id, 'wallet_connect')
    } finally {
        stellarStore.getState().setWallets([])
        stellarStore.getState().setActive(undefined, undefined)
    }
})

test('routes Stellar registry wallets through the shared QR modal', async () => {
    const walletConnectSnapshot = {
        id: 'wallet_connect',
        name: 'WalletConnect',
        type: 'BRIDGE_WALLET',
        isAvailable: true,
        isPlatformWrapper: false,
        icon: 'walletconnect.png',
        url: 'https://walletconnect.com/',
    }
    stellarStore.getState().setWallets([walletConnectSnapshot])

    let displayUriListener
    let selectedConnector = {
        id: 'freighter-mobile',
        name: 'Freighter Mobile',
        icon: 'freighter-mobile.png',
        type: 'walletConnect',
        source: 'registry',
        providerName: 'Stellar',
        mobile: { native: 'freighter://', universal: 'https://freighter.app' },
    }
    const qrStates = []
    const recentConnectors = []
    const manager = {
        onDisplayUri: listener => {
            displayUriListener = listener
            return () => { displayUriListener = undefined }
        },
        connect: async walletId => {
            assert.equal(walletId, 'wallet_connect')
            displayUriListener?.('wc:stellar-pairing')
            return { address: sourceKey.publicKey() }
        },
        disconnect: async () => {},
    }
    const service = new StellarConnectionService(manager)
    service.configure({
        getSelectedConnector: () => selectedConnector,
        setSelectedConnector: connector => {
            selectedConnector = connector
            qrStates.push(connector.qr)
        },
        addRecentConnector: connector => recentConnectors.push(connector),
        isMobilePlatform: false,
    })

    try {
        const connected = await service.connectWallet({ connector: selectedConnector })

        assert.deepEqual(qrStates, [
            { state: 'loading', value: undefined },
            { state: 'fetched', value: 'wc:stellar-pairing', deepLink: 'wc:stellar-pairing' },
        ])
        assert.equal(connected.id, 'freighter-mobile')
        assert.equal(connected.displayName, 'Freighter Mobile - Stellar')
        assert.equal(recentConnectors[0].id, 'freighter-mobile')
    } finally {
        stellarStore.getState().setWallets([])
        stellarStore.getState().setActive(undefined, undefined)
    }
})

test('only a declined wallet prompt is a rejection; pre-flight and submit failures are failures', async t => {
    const signTransaction = stellarKitManager.signTransaction
    const fixture = buildFixture()
    const params = {
        selectedWallet: { address: sourceKey.publicKey() },
        depositAddress: fixture.depository,
        network: {
            name: 'STELLAR_TESTNET',
            type: 'stellar',
            chain_id: fixture.networkPassphrase,
            node_url: 'https://error-stage.example',
        },
        token: fixture.token,
        amountInBaseUnits: fixture.amount,
        encodedArgs: fixture.encodedArgs,
        sequenceNumber: fixture.depositId,
        callData: '',
    }
    const provider = createStellarTransfer()
    const thrownBy = promise => promise.then(() => assert.fail('must throw'), error => error)
    const installHappyPath = () => {
        t.mock.method(Horizon.Server.prototype, 'root', async () => ({ network_passphrase: fixture.networkPassphrase }))
        t.mock.method(rpc.Server.prototype, 'getNetwork', async () => ({ passphrase: fixture.networkPassphrase }))
        t.mock.method(Horizon.Server.prototype, 'loadAccount', async address => new Account(address, sourceSequence))
        t.mock.method(Horizon.Server.prototype, 'fetchBaseFee', async () => 100)
        t.mock.method(rpc.Server.prototype, 'prepareTransaction', async () => fixture.transaction)
        t.mock.method(stellarKitManager, 'revalidate', async () => {})
        t.mock.method(stellarKitManager, 'signTransaction', async (envelope, passphrase, address) => {
            const transaction = TransactionBuilder.fromXdr(envelope, passphrase)
            transaction.sign(sourceKey)
            return { signedTxXdr: transaction.toXdr(), signerAddress: address }
        })
        t.mock.method(Horizon.Server.prototype, 'submitTransaction', async () => ({ successful: true, hash: 'deposit-hash' }))
    }

    // A closed socket while loading the account contains 'closed' but is not the user's decision.
    installHappyPath()
    const socketClosed = new Error('WebSocket connection closed')
    t.mock.method(Horizon.Server.prototype, 'loadAccount', async () => { throw socketClosed })
    let thrown = await thrownBy(provider.executeTransfer(params))
    assert.equal(thrown.name, 'UnexpectedErrorMessage')
    assert.equal(thrown.cause, socketClosed)
    assert.equal(isUserRejection(thrown), false)
    assert.equal(typeof thrown.message, 'string')

    // The wallet prompt is the only stage where a decline can happen.
    installHappyPath()
    const declined = new Error('User declined')
    t.mock.method(stellarKitManager, 'signTransaction', async () => { throw declined })
    thrown = await thrownBy(provider.executeTransfer(params))
    assert.equal(thrown.name, 'TransactionRejected')
    assert.equal(thrown.reasonCode, 'user_rejected')
    assert.equal(thrown.cause, declined)
    assert.equal(isUserRejection(thrown), true)

    // Exercise the real manager as well: wrapping SDK errors must not erase
    // rejection codes, nested causes, or any of dev's signing-prompt wording.
    for (const original of [
        ...['User rejected', 'User declined', 'Request cancelled', 'Request denied', 'Permission denied',
            'User denied transaction signature', 'Popup was closed by the user',
            'Action request was rejected by the user.'].map(message => new Error(message)),
        { code: 4001 },
        { code: '4001', message: 'Wallet request failed' },
        { code: 5000, message: 'Wallet request failed' },
        new Error('Wallet request failed', { cause: { code: 4001 } }),
        'User rejected the request',
    ]) {
        installHappyPath()
        t.mock.method(stellarKitManager, 'signTransaction', signTransaction)
        t.mock.method(stellarKitManager, 'requireKit', () => ({
            setNetwork() {},
            signTransaction: async () => { throw original },
        }))
        const submit = t.mock.method(Horizon.Server.prototype, 'submitTransaction', async () => assert.fail('a cancellation must not submit'))
        thrown = await thrownBy(provider.executeTransfer(params))
        assert.equal(thrown.name, 'TransactionRejected')
        assert.equal(thrown.reasonCode, 'user_rejected')
        assert.equal(thrown.cause, original)
        assert.equal(isUserRejection(thrown), true)
        assert.equal(submit.mock.callCount(), 0)
    }

    // Signing must preserve an existing UI label, cause and classification.
    for (const [name, message, reasonCode] of [
        ['InsufficientFunds', 'Transaction rejected: insufficient balance', 'insufficient_funds'],
        ['WaletMismatch', 'The selected account does not match', undefined],
        ['TransactionRejected', 'User declined', 'user_rejected'],
    ]) {
        installHappyPath()
        const labelled = Object.assign(new Error(message, { cause: new Error('Wallet response') }), { name, reasonCode })
        t.mock.method(stellarKitManager, 'signTransaction', async () => { throw labelled })
        thrown = await thrownBy(provider.executeTransfer(params))
        assert.equal(thrown, labelled)
        assert.equal(isUserRejection(thrown), reasonCode === 'user_rejected')
    }

    // Horizon result codes after signing map to funds / failed, never to a decline.
    installHappyPath()
    const underfunded = new TransactionFailedError('Transaction submission failed', {
        data: { extras: { result_codes: { transaction: 'tx_insufficient_balance' } } },
    })
    t.mock.method(Horizon.Server.prototype, 'submitTransaction', async () => { throw underfunded })
    thrown = await thrownBy(provider.executeTransfer(params))
    assert.equal(thrown.name, 'InsufficientFunds')
    assert.equal(thrown.cause, underfunded)
    assert.equal(isUserRejection(thrown), false)
})

test('Stellar error mapping is pure: prompt vocabulary applies to the signing stage only', () => {
    // Albedo rejects the prompt with a plain Error carrying no code.
    for (const message of ['User declined', 'Request cancelled', 'Request denied', 'Session closed', 'Popup was closed by the user', 'Action request was rejected by the user.']) {
        const original = new Error(message)
        const signing = toSigningError(original)
        assert.equal(signing.name, 'TransactionRejected', message)
        assert.equal(signing.cause, original)
        assert.equal(isUserRejection(signing), true, message)
        const elsewhere = toTransferError(original)
        assert.equal(elsewhere.name, 'UnexpectedErrorMessage', message)
        assert.equal(elsewhere.cause, original)
        assert.equal(elsewhere.message, message)
        assert.equal(isUserRejection(elsewhere), false, message)
    }
    const structured = toSigningError({ code: 4001, message: 'User rejected the request.' })
    assert.equal(isUserRejection(structured), true)
    const walletFailure = toSigningError(new Error('Signer unavailable'))
    assert.equal(walletFailure.name, 'UnexpectedErrorMessage')
    assert.equal(isUserRejection(walletFailure), false)

    const stale = toTransferError(new TransactionFailedError('failed', { data: { extras: { result_codes: { transaction: 'tx_bad_seq' } } } }))
    assert.equal(stale.name, 'TransactionFailed')
    assert.equal(stale.message, 'The signed Stellar transaction became stale')
    const horizon = toTransferError(new TransactionFailedError('failed', { data: { extras: { result_codes: { transaction: 'tx_failed', operations: ['op_bad_auth'] } } } }))
    assert.equal(horizon.name, 'TransactionFailed')
    assert.equal(isUserRejection(horizon), false)
    const reserve = toTransferError(new TransactionFailedError('failed', { data: { extras: { result_codes: { transaction: 'tx_failed', operations: ['op_low_reserve'] } } } }))
    assert.equal(reserve.name, 'InsufficientFunds')
    // Errors that already carry a label pass through untouched.
    const labelled = Object.assign(new Error('expired'), { name: 'TransactionExpired' })
    assert.equal(toTransferError(labelled), labelled)
})

function failFirstKitInit(t) {
    const hadWindow = 'window' in globalThis
    if (!hadWindow) {
        globalThis.window = {}
    }
    t.after(() => {
        stellarKitManager.dispose()
        stellarStore.getState().setWallets([])
        if (!hadWindow) {
            delete globalThis.window
        }
    })
    stellarKitManager.dispose()

    const chunkError = Object.assign(new Error('Loading chunk 4318 failed.'), { name: 'ChunkLoadError' })
    const recovered = { id: 'freighter', name: 'Freighter', type: 'HOT_WALLET', isAvailable: true, isPlatformWrapper: false, icon: '', url: '' }
    const state = { attempts: 0, chunkError, recovered }
    t.mock.method(stellarKitManager, 'initialize', async () => {
        state.attempts += 1
        if (state.attempts === 1) {
            throw chunkError
        }
        stellarStore.getState().setWallets([recovered])
    })
    return state
}

test('a failed kit initialization is retried by the next wallet call', async t => {
    const state = failFirstKitInit(t)
    const refreshSupportedWallets = t.mock.fn(async () => [])
    t.mock.method(stellarKitManager, 'requireKit', () => ({ refreshSupportedWallets }))

    await assert.rejects(stellarKitManager.init(), error => error === state.chunkError)
    await assert.doesNotReject(stellarKitManager.refreshWallets())
    assert.equal(state.attempts, 2)
    assert.equal(refreshSupportedWallets.mock.callCount(), 1)
})

test('opening the connect modal recovers connectors after a failed kit initialization', async t => {
    const state = failFirstKitInit(t)
    const connection = createStellarConnection({
        networks: [],
    })
    t.after(() => {
        connectModalStore._syncOpen(false)
        connection.destroy()
    })

    await assert.rejects(stellarKitManager.init(), error => error === state.chunkError)
    assert.deepEqual(connection.store.getState().availableConnectors, [])

    connectModalStore._syncOpen(true)
    assert.equal(state.attempts, 2)
    await stellarKitManager.init()

    assert.deepEqual(connection.store.getState().availableConnectors.map(connector => connector.id), ['freighter'])
})
