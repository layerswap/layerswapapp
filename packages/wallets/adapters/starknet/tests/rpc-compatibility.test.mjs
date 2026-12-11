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

function mockRpc(t, specVersion, balanceInWei = 1250000n) {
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
                result = [{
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

async function connectWallet(t, version = '5.1.0') {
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
    const connector = { id: 'argentX', name: 'Ready X', icon: '', wallet: walletProvider,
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
        assert.equal(balances[0].amount, 1_250_000n)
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

        const fee = await new StarknetGasProvider().getGas({ network, token, wallet, amount: 1_250_000n })
        assert.equal(fee.gas, 30_000n)
        assert.equal(fee.maxFee, 120_000n)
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

test('gas estimation encodes the exact amount', async () => {
    let calldata
    const wallet = { address, metadata: { starknetAccount: { address, estimateInvokeFee: async ([transfer]) => {
        calldata = transfer.calldata
        return { overall_fee: 1000n }
    } } } }
    await new StarknetGasProvider().getGas({ network, token, wallet, amount: 40628320751147058n })
    assert.deepEqual(calldata.slice(1).map(BigInt), [40628320751147058n, 0n])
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
    await new StarknetGasProvider().getGas({ network, token, wallet, amount: 1n })
    const estimates = requests.filter(request => request.method === 'starknet_estimateFee')
    assert.deepEqual(estimates.map(e => e.params.request[0].sender_address), [address])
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
    const estimate = wallet => provider.getGas({ network, token, wallet, address: wallet.address, amount: 1n })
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
    await assert.rejects(pending, /account changed/)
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

    // The SDK's own listener throws on an empty account list.
    assert.throws(() => extension.emit('accountsChanged', []), TypeError)
    assert.deepEqual(service.buildProvider().connectedWallets, [])
    assert.equal(useStarknetStore.getState().starknetAccounts.braavos, undefined)
})

test('a balance that does not fit a JavaScript number stays exact', async t => {
    mockRpc(t, '0.10.3', 40628320751147058n)
    const eth = { ...token, symbol: 'ETH', decimals: 18 }
    const [balance] = await new StarknetBalanceProvider().fetchBalance(address, { ...network, token: eth, tokens: [eth] })
    assert.equal(balance.amount, 40628320751147058n)
})
