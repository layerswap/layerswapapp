import assert from 'node:assert/strict'
import test from 'node:test'
import { EventEmitter } from 'node:events'
import { config, hash } from 'starknet-rpc'
import { StarknetBalanceProvider } from '../dist/esm/starknetBalanceProvider.js'
import { StarknetNftProvider } from '../dist/esm/starknetNftProvider.js'
import { StarknetGasProvider } from '../dist/esm/starknetGasProvider.js'
import { StarknetConnectionService } from '../dist/esm/service/StarknetConnectionService.js'
import { createStarknetTransfer } from '../dist/esm/transferProvider/createStarknetTransfer.js'

import { starknetConnectorManager } from '../dist/esm/service/starknetConnectorManager.js'
import { useStarknetStore } from '../dist/esm/service/starknetStore.js'

const address = '0x123'
const cairo0Address = '0xc0'
const token = { symbol: 'STRK', contract: '0x456', decimals: 6 }
const nftContract = '0x789'
const chainId = '0x534e5f5345504f4c4941'
const network = {
    name: 'STARKNET_SEPOLIA',
    type: 'starknet',
    node_url: 'https://rpc.example/custom/path?apiKey=test',
    token,
    tokens: [token],
}

function mockRpc(t, specVersion, balanceInWei = 1250000n, feeEstimate) {
    const requests = []
    const originalFetch = config.get('fetch')
    t.after(() => config.set('fetch', originalFetch))
    config.set('fetch', async (url, options) => {
        assert.equal(url, network.node_url, 'Preserve the configured RPC URL')
        const request = JSON.parse(options.body)
        requests.push(request)
        let result
        switch (request.method) {
            case 'starknet_specVersion': result = specVersion; break
            case 'starknet_call':
                assert.equal(request.params.request.entry_point_selector, hash.getSelectorFromName('balanceOf'))
                assert.deepEqual(request.params.request.calldata, [address])
                result = request.params.request.contract_address === nftContract ? ['0x3'] : ['0x' + balanceInWei.toString(16), '0x0']
                break
            case 'starknet_chainId': result = chainId; break
            case 'starknet_getNonce': result = '0x1'; break
            case 'starknet_getClassAt':
                result = request.params.contract_address === cairo0Address
                    ? { program: '0x1', abi: [], entry_points_by_type: { CONSTRUCTOR: [], EXTERNAL: [], L1_HANDLER: [] } }
                    : { sierra_program: ['0x1'], contract_class_version: '0.1.0', abi: '[]', entry_points_by_type: { CONSTRUCTOR: [], EXTERNAL: [], L1_HANDLER: [] } }
                break
            case 'starknet_getBlockWithTxs':
                result = {
                    block_number: 100,
                    transactions: Array.from({ length: 10 }, () => ({ type: 'INVOKE', version: '0x3', tip: '0x0' })),
                }
                break
            case 'starknet_estimateFee':
                result = [feeEstimate ?? {
                    l1_gas_consumed: '0x64', l1_gas_price: '0x64',
                    l1_data_gas_consumed: '0x64', l1_data_gas_price: '0x64',
                    l2_gas_consumed: '0x64', l2_gas_price: '0x64',
                    overall_fee: '0x7530', unit: 'FRI',
                }]
                break
            default: assert.fail(`Unexpected RPC method: ${request.method}`)
        }
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: request.id, result }))
    })
    return requests
}

function walletService(t, connector) {
    const originalState = useStarknetStore.getState()
    const service = new StarknetConnectionService()
    t.after(() => {
        service.dispose()
        starknetConnectorManager.dispose()
        useStarknetStore.setState(originalState, true)
    })
    starknetConnectorManager.register([connector])
    service.setNetworks([network])
    return service
}

async function connectWallet(t, version = '5.1.0', connectorId = 'argentX') {
    const walletRequests = []
    const walletProvider = {
        on: () => {},
        request: async request => {
            walletRequests.push(request)
            if (request.type === 'wallet_requestAccounts') return [address]
            if (request.type === 'wallet_addInvokeTransaction') return { transaction_hash: '0xabc' }
            if (request.type === 'wallet_signTypedData') return ['0x1', '0x2']
            assert.fail(`Unexpected wallet request: ${request.type}`)
        },
    }
    Object.defineProperty(walletProvider, 'version', typeof version === 'function' ? { get: version } : { value: version })
    const connector = { id: connectorId, name: connectorId, icon: '', wallet: walletProvider,
        connect: async () => ({ account: address, chainId: BigInt(chainId) }) }
    const wallet = await walletService(t, connector).connectWallet({ connector })
    assert.ok(wallet, 'Wallet initialization must succeed')
    return { wallet, walletRequests }
}

for (const specVersion of ['0.10.0', '0.10.1', '0.10.2', '0.10.3', '0.10.4', '0.9.0']) {
    test(`token and NFT balances work with RPC ${specVersion}`, async t => {
        const requests = mockRpc(t, specVersion)
        const balances = await new StarknetBalanceProvider().fetchBalance(address, network)
        assert.equal(balances.length, 1)
        assert.equal(balances[0].amount, 1.25)
        assert.equal(balances[0].error, undefined)
        assert.equal(await new StarknetNftProvider().getBalance({ address, network, contractAddress: nftContract }), 3)
        assert.equal(requests.filter(r => r.method === 'starknet_specVersion').length, 2)
        assert.equal(requests.filter(r => r.method === 'starknet_call').length, 2)
        assert.ok(requests.filter(r => r.method === 'starknet_call').every(r => r.params.block_id === 'latest'))
    })

    test(`wallet fee estimation, transfers, and signing work with RPC ${specVersion}`, async t => {
        const requests = mockRpc(t, specVersion)
        const { wallet, walletRequests } = await connectWallet(t)
        assert.equal(wallet.version, '5.1.0')
        assert.equal(wallet.metadata.starknetAccount.provider.readSpecVersion(), specVersion)

        const fee = await new StarknetGasProvider().getGas({ network, token, wallet, amount: 1.25 })
        assert.equal(fee.gas, 0.03)
        assert.equal(fee.maxFee, 0.12)
        assert.equal(fee.token, token)
        const estimate = requests.find(r => r.method === 'starknet_estimateFee')
        assert.deepEqual(estimate.params.simulation_flags, ['SKIP_VALIDATE'])
        assert.equal(estimate.params.request[0].sender_address, address)
        assert.equal(estimate.params.request[0].version, '0x100000000000000000000000000000003')
        assert.deepEqual(estimate.params.request[0].signature, [])
        assert.ok(estimate.params.request[0].resource_bounds.l1_data_gas)
        assert.ok(estimate.params.request[0].resource_bounds.l2_gas)

        const calls = [{ contractAddress: token.contract, entrypoint: 'transfer', calldata: ['0x999', '0xf4240', '0x0'] }]
        const txHash = await createStarknetTransfer().executeTransfer({ callData: JSON.stringify(calls) }, wallet)
        assert.equal(txHash, '0xabc')
        const invoke = walletRequests.find(r => r.type === 'wallet_addInvokeTransaction')
        assert.deepEqual(invoke.params.calls, [{ contract_address: token.contract, entry_point: 'transfer', calldata: calls[0].calldata }])

        // Paradex derives credentials via this wallet signing API.
        const typedData = { types: {}, primaryType: 'Message', domain: {}, message: {} }
        assert.deepEqual(await wallet.metadata.starknetAccount.signMessage(typedData), ['0x1', '0x2'])
        assert.deepEqual(walletRequests.at(-1), { type: 'wallet_signTypedData', params: typedData })
    })
}

test('STRK Max reserves the native fee cap from the Ready X review', async t => {
    const strk = { ...token, decimals: 18 }
    const strkNetwork = { ...network, token: strk }
    const balance = 7815757172831246569568n
    const previousMax = 7815681654632551692890n
    // For this transfer the review returned 3,107,200 L2 gas at 41,812,227,462
    // and 384 L1 data gas at 75,328,009,228. L1 execution gas was zero.
    const walletCap = 3107200n * 41812227462n + 384n * 75328009228n
    const hex = value => '0x' + value.toString(16)
    mockRpc(t, '0.10.3', balance, {
        l2_gas_consumed: hex(1553600n), l2_gas_price: hex(20906113731n),
        l1_data_gas_consumed: hex(192n), l1_data_gas_price: hex(37664004614n),
        l1_gas_consumed: '0x0', l1_gas_price: '0x1', unit: 'FRI', overall_fee: hex(32486969781367488n),
    })
    const { wallet } = await connectWallet(t)
    const fee = await new StarknetGasProvider().getGas({ wallet, network: strkNetwork, token: strk, amountInBaseUnits: String(previousMax) })
    assert.ok(balance - previousMax < walletCap)
    assert.equal(fee.gas, 0.032486969781367488)
    assert.equal(fee.maxFee, Number(walletCap) / 1e18)
    assert.equal(fee.maxFeeInBaseUnits, walletCap.toString())
})

test('other Starknet wallets retain the SDK fee overhead', async t => {
    mockRpc(t, '0.10.3')
    const { wallet } = await connectWallet(t, '5.1.0', 'braavos')
    const fee = await new StarknetGasProvider().getGas({ network, token, wallet, amount: 1 })
    assert.equal(fee.gas, 0.0675)
    assert.equal(fee.maxFee, undefined)
})

test('gas estimation converts fractional and scientific-notation amounts to base units', async () => {
    for (const [amount, decimals, baseUnits] of [
        [0.75, 18, 750000000000000000n],
        [0.1, 18, 100000000000000000n],
        [1.25, 6, 1250000n],
        [1e-8, 18, 10000000000n],
        [undefined, 18, 100000n],
    ]) {
        let calldata
        const wallet = { metadata: { starknetAccount: { estimateInvokeFee: async ([transfer]) => {
            calldata = transfer.calldata
            return { overall_fee: 1000n }
        } } } }
        await new StarknetGasProvider().getGas({ network, token: { ...token, decimals }, wallet, amount })
        assert.deepEqual(calldata.slice(1).map(BigInt), [baseUnits, 0n], `Encode ${amount} with ${decimals} decimals`)
    }
})

test('preview waits for the wallet and sends only amounts representable by the selected token', async () => {
    const provider = new StarknetGasProvider()
    const calls = []
    const wallet = { metadata: { starknetAccount: { estimateInvokeFee: async ([transfer]) => {
        calls.push(BigInt(transfer.calldata[1]))
        return { overall_fee: 1000n }
    } } } }
    const args = { network, wallet, token: { ...token, decimals: 6 }, amount: 0.04900722792371034 }
    assert.equal(await provider.getGas({ ...args, wallet: undefined }), undefined)
    assert.equal(await provider.getGas(args), undefined)
    await provider.getGas({ ...args, amount: 0.049007 })
    await provider.getGas({ ...args, token: { ...token, decimals: 18 }, amount: 0.5, amountInBaseUnits: '499999999999999999' })
    assert.deepEqual(calls, [49007n, 499999999999999999n])
})

test('rejects unsupported RPC versions before requesting a balance', async t => {
    const requests = mockRpc(t, '0.8.1')
    await assert.rejects(new StarknetBalanceProvider().fetchBalance(address, network), /not compatible/)
    assert.deepEqual(requests.map(r => r.method), ['starknet_specVersion'])
})

test('restoring a changed account uses and persists the wallet-reported sender', async t => {
    const requests = mockRpc(t, '0.10.3')
    const walletRequests = []
    const connector = { id: 'braavos', name: 'Braavos', icon: '', wallet: {
        on() {},
        async request(request) { walletRequests.push(request); return [address] },
    } }
    const stale = '0x456'
    const service = walletService(t, connector)
    const store = useStarknetStore.getState()
    store.addAccount(connector.id, stale)
    store.setActiveWallet(stale)
    await service.hydrateStoredWallets()
    const state = useStarknetStore.getState()
    assert.equal(state.activeWalletAddress, address)
    assert.equal(state.starknetAccounts.braavos, address)
    assert.deepEqual(walletRequests, [{ type: 'wallet_requestAccounts', params: { silent_mode: true } }])
    const [wallet] = state.connectedWallets
    assert.equal(wallet.address, address)
    const provider = new StarknetGasProvider()
    await provider.getGas({ address: '0x000123', network, token, wallet, amount: 1 })
    await assert.rejects(provider.getGas({ address: stale, network, token, wallet, amount: 1 }), {
        code: 'STARKNET_SENDER_MISMATCH',
    })
    const estimates = requests.filter(request => request.method === 'starknet_estimateFee')
    assert.deepEqual(estimates.map(e => e.params.request[0].sender_address), [address])
})

test('overlapping restores and retries for an unavailable connector preserve a pending estimate', async t => {
    mockRpc(t, '0.10.3')
    const started = Promise.withResolvers()
    const firstRead = Promise.withResolvers()
    let accountReads = 0
    const connector = { id: 'braavos', name: 'Braavos', icon: '', wallet: {
        on() {},
        async request() {
            if (++accountReads === 1) {
                started.resolve()
                await firstRead.promise
            }
            return [address]
        },
    } }
    const service = walletService(t, connector)
    starknetConnectorManager.register([connector, { id: 'locked', icon: '', available: () => false }])
    const store = useStarknetStore.getState()
    store.addAccount('locked', '0x999')
    store.addAccount(connector.id, address)
    store.setActiveWallet(address)
    const slowRestore = service.hydrateStoredWallets()
    await started.promise
    await service.hydrateStoredWallets()
    const wallet = service.buildProvider().activeWallet
    const fee = Promise.withResolvers()
    wallet.metadata.starknetAccount.estimateInvokeFee = () => fee.promise
    const estimate = new StarknetGasProvider().getGas({ address, wallet, network, token, amount: 1 })

    firstRead.resolve()
    await slowRestore
    await service.hydrateStoredWallets()
    fee.resolve({ overall_fee: 30000n })
    assert.equal((await estimate).gas, 0.03)
    assert.equal(service.buildProvider().activeWallet, wallet)
    assert.equal(accountReads, 2)
})

test('the exact Max balance reaches transfer calldata even when Number rounds it up by two wei', async t => {
    const wei = 40628320751147058n
    mockRpc(t, '0.10.3', wei)
    const eth = { ...token, symbol: 'ETH', decimals: 18 }
    const [balance] = await new StarknetBalanceProvider().fetchBalance(address, { ...network, token: eth, tokens: [eth] })
    assert.equal(balance.amountInBaseUnits, String(wei))
    assert.equal(String(balance.amount), '0.04062832075114706')
    let calldata
    const wallet = { address, metadata: { starknetAccount: { address, estimateInvokeFee: async ([call]) => {
        calldata = call.calldata
        return { overall_fee: 1n }
    } } } }
    await new StarknetGasProvider().getGas({ network, token: eth, wallet, amount: balance.amount, amountInBaseUnits: balance.amountInBaseUnits })
    assert.deepEqual(calldata.slice(1).map(BigInt), [wei, 0n])
})

test('switching from Cairo 0 to Cairo 1 rejects the pending estimate and encodes the next one for the new sender', async t => {
    const requests = mockRpc(t, '0.10.3')
    let selected = cairo0Address
    const extension = new EventEmitter()
    extension.request = async request => {
        assert.equal(request.type, 'wallet_requestAccounts')
        return [selected]
    }
    const connector = { id: 'braavos', name: 'Braavos', icon: '', wallet: extension,
        connect: async () => ({ account: selected, chainId: BigInt(chainId) }), disconnect: async () => {} }
    const service = walletService(t, connector)
    const wallet = await service.connectWallet({ connector })
    const provider = new StarknetGasProvider()
    const estimate = wallet => provider.getGas({ network, token, wallet, address: wallet.address, amount: 1 })
    const account = wallet.metadata.starknetAccount
    const estimateInvokeFee = account.estimateInvokeFee.bind(account)
    const started = Promise.withResolvers(), resume = Promise.withResolvers()
    account.estimateInvokeFee = async (...args) => {
        const result = await estimateInvokeFee(...args)
        started.resolve()
        await resume.promise
        return result
    }
    const pending = estimate(wallet)
    await started.promise
    selected = '0xabc'
    extension.emit('accountsChanged', [selected])
    resume.resolve()
    await assert.rejects(pending, { code: 'STARKNET_SENDER_MISMATCH' })
    const updated = service.buildProvider().activeWallet
    assert.equal(updated.address, selected)
    assert.deepEqual(updated.addresses, [selected])
    assert.equal(useStarknetStore.getState().starknetAccounts.braavos, selected)
    await estimate(updated)
    await estimate(updated)
    const invokes = requests.filter(r => r.method === 'starknet_estimateFee').map(r => r.params.request[0])
    assert.deepEqual(invokes.map(tx => tx.sender_address), [cairo0Address, selected, selected])
    // Cairo 0 puts the first call's offset here. Cairo 1 puts its calldata length here.
    assert.deepEqual(invokes.map(tx => BigInt(tx.calldata[3])), [0n, 3n, 3n])
    assert.notEqual(updated.metadata.starknetAccount, account)
    extension.emit('accountsChanged', ['0x00ABC'])
    assert.equal(service.buildProvider().activeWallet, updated)
    assert.equal(extension.listenerCount('accountsChanged'), 1)
    assert.equal(extension.listenerCount('networkChanged'), 1)

    await service.hydrateStoredWallets()
    assert.equal(extension.listenerCount('accountsChanged'), 1)
    extension.emit('accountsChanged', [])
    assert.deepEqual(service.buildProvider().connectedWallets, [])
    assert.equal(useStarknetStore.getState().starknetAccounts.braavos, undefined)
    assert.equal(extension.listenerCount('accountsChanged'), 0)
    await service.connectWallet({ connector })
    const secondWidget = new StarknetConnectionService()
    t.after(() => secondWidget.dispose())
    service.dispose()
    extension.emit('accountsChanged', ['0xdef'])
    assert.equal(secondWidget.buildProvider().activeWallet.address, '0xdef')
    secondWidget.dispose()
    assert.equal(extension.listenerCount('accountsChanged'), 0)
    assert.equal(extension.listenerCount('networkChanged'), 0)
    extension.emit('accountsChanged', [address])
    assert.equal(useStarknetStore.getState().starknetAccounts.braavos, '0xdef')
})
