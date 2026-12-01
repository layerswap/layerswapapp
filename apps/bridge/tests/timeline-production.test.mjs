import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { JSDOM } from 'jsdom';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const core = new URL('../../../packages/widget/core/src/', import.meta.url);
const coreRequire = createRequire(new URL('../package.json', core));
const dom = new JSDOM('<div id="root"></div>', { url: 'https://widget.example.invalid' });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
globalThis.localStorage = dom.window.localStorage;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: useSWR, SWRConfig, useSWRConfig } = coreRequire('swr');
const container = document.getElementById('root');
const noop = () => {};
const empty = () => null;
const childrenOnly = ({ children }) => React.createElement(React.Fragment, null, children);

// Use current source with real React state. Only external services and unrelated
// presentation are replaced, so these regressions do not depend on a dist build.
function loadSource(path, imports = {}) {
    const { outputText } = ts.transpileModule(readFileSync(new URL(path, core), 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
    });
    const module = { exports: {} };
    new Function('require', 'module', 'exports', outputText)(name => {
        if (name === 'react' || name === 'react/jsx-runtime') return require(name);
        if (name === '../components/utils/resolveSwapFlow.js') return loadSource("components/utils/resolveSwapFlow.ts");
        if (name === '../../helpers/depositActions.js') return loadSource('helpers/depositActions.ts');
        if (name in imports) {
            if (name === '@/context/swap' && path === `${withdraw}SwapDetails.tsx`) {
                const context = imports[name];
                return { ...context, useSwapDataState: () => {
                    const state = context.useSwapDataState();
                    return { ...state, flow: state.flow ?? resolveSwapFlow({
                        swapData: state.swapBasicData, depositActions: state.depositActionsResponse,
                        quote: state.quote, walletExecutionStarted: state.walletExecutionStarted,
                        resolved: imports['@/hooks/useResolvedSwapStatus'].useResolvedSwapStatus(),
                    }) };
                } };
            }
            if (name === '@/stores/swapTransactionStore') return { getAtomicBatch: noop, ...imports[name] };
            return imports[name];
        }
        if (name === './resolveTransferGas' || name === '@/lib/gases/resolveTransferGas') return transferGas;
        if (name === '@layerswap/widget-types' && path.endsWith('/Wallet/Common/buttons.tsx')) return transferTypes;
        if (path === `${withdraw}SwapDetails.tsx`) {
            if (name === './Page2Controller') return { Page2Controller: ({ children }) => children({ controls: imports['@/hooks/useResolvedSwapStatus'].useResolvedSwapStatus().showWithdrawScreen ? React.createElement(imports['./Withdraw'].default) : null }) };
            if (name === './Processing/Processing') return { useProcessingController: props => props };
            if (name === './Presentation/ProcessingView') return { getProcessingProgress: props => props };
            if (name === './Presentation/Page2Presenter') return { Page2Presenter: ({ controls, footer, renderFooter, progress, ...props }) => React.createElement(sections.SwapContentView, { ...props, progress: React.createElement(imports['./Processing'].default, { inputFailureMessage: progress?.inputFailureMessage }) }, controls, footer ? renderFooter(footer) : null) };
        }
        if (name === './WalletExecutionTransition') return transition;
        if (name === '../Wallet/Common/actionMessage') return { useActionMessage: () => null };
        if (name === '@/components/utils/resolveSwapFlow') return loadSource('components/utils/resolveSwapFlow.ts');
        if (name === '@/lib/swapExecution') return { recordSwapExecution: noop };
        if (name === '@/hooks/useWithdrawalProvider') return { useWithdrawalProvider: () => undefined };
        if (name.endsWith('/useWithdrawalExecution')) return loadSource(`${withdraw}useWithdrawalExecution.ts`);
        if (name.endsWith('/withdrawalHelpers')) return loadSource(`${withdraw}withdrawalHelpers.ts`);
        if (name.endsWith('/reportWithdrawalError')) return loadSource(`${withdraw}reportWithdrawalError.ts`, imports);
        if (name === '@/hooks/useAtomicBatchCapability') return { useAtomicBatchCapability: () => false };
        if (name === '@/helpers/atomicBatch') return { isAtomicBatchEligible: () => false };
        if (name === '@/lib/extendedRoutes/registry') return { isExtendedSourceNetwork: () => false, getExtendedProviderForNetwork: () => undefined };
        if (name === '@/lib/atomicBatchExecution') return { executeAtomicBatch: () => assert.fail('legacy flow cannot submit an atomic batch') };
        if (name === '@/lib/resolvers/resolverService') return { resolverService: { getTransferResolver: () => ({ reportsWalletPrompt: () => false }) } };
        if (name === '@/hooks/useClientLayoutEffect') return { useClientLayoutEffect: React.useLayoutEffect };
        if (name === '@/lib/amountPresets') return loadSource('lib/amountPresets.ts', {
            '@/lib/gases/resolveGasBalanceBudget': loadSource('lib/gases/resolveGasBalanceBudget.ts'),
            '@/components/Input/Amount/helpers': loadSource('components/Input/Amount/helpers.ts', {
                '@/components/utils/RoundDecimals': loadSource('components/utils/RoundDecimals.ts'),
                '@/lib/gases/resolveGasBalanceBudget': loadSource('lib/gases/resolveGasBalanceBudget.ts'),
            }),
            '@/components/utils/RoundDecimals': loadSource('components/utils/RoundDecimals.ts'),
            '@layerswap/utils/known-ids': coreRequire('@layerswap/utils/known-ids'),
        });
        // The send button's chain-switch helper is real logic, not presentation: load it
        // with the button's own lifecycle and rejection stubs instead of stubbing it away.
        if (name === './ensureSourceChain') {
            return loadSource('components/Pages/Swap/Withdraw/Wallet/Common/ensureSourceChain.ts', {
                '@/lib/swapLifecycle': imports['@/lib/swapLifecycle'],
                './isUserRejection': imports['./isUserRejection'],
            });
        }
        if (name.endsWith('/TransferBlock')) return { TransferBlock: ({ children }) => React.createElement(React.Fragment, null, children) };
        if (name === '@/hooks/useHasSubmittedTransfer') return { useHasSubmittedTransfer: () => false };
        throw new Error(`Unexpected dependency: ${name}`);
    }, module, module.exports);
    return module.exports;
}

function loadDepositActionPolling(api, stores, swapContext) {
    return loadSource('hooks/useDepositActionPolling.ts', {
        swr: { default: useSWR, useSWRConfig },
        '@/lib/apiClients/layerSwapApiClient': api,
        '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
        '@/helpers/gasless': gasless,
        '@/stores/swapTransactionStore': stores,
        '@/context/swap': swapContext,
        './useClientLayoutEffect': { useClientLayoutEffect: React.useLayoutEffect },
    });
}

const withdraw = 'components/Pages/Swap/Withdraw/';
const fees = 'components/Pages/Swap/Form/FeeDetails/';
const gasless = loadSource('helpers/gasless.ts');
const { browserOnlyMiddleware } = loadSource('../../../utils/src/common.ts', {
    './formatUnits.js': { formatUnits: () => '' },
    './parseUnits.js': { parseUnits: () => 0n },
});
const { resolveSwapFlow } = loadSource('components/utils/resolveSwapFlow.ts');
const addressModule = loadSource('../../../utils/src/address/Address.ts', {
    './validator': { isValidAddress: () => false },
    './formatter': {
        addressFormat: ({ address, network }) => network?.type === 'evm' ? address.toLowerCase() : address,
    },
});
const transferTypes = loadSource('../../types/src/resolvers/transfer.ts');
const transferGas = loadSource('lib/gases/resolveTransferGas.ts', {
    '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
});

const { useGaslessPreferenceStore } = loadSource('stores/gaslessPreferenceStore.ts', { zustand: coreRequire('zustand') });
const motion = {
    '../Processing/StepsComponent': { StepsPanelProvider: childrenOnly },
    'framer-motion': { motion: { div: childrenOnly, span: childrenOnly }, AnimatePresence: childrenOnly, useIsPresent: () => true },
    '@/hooks/useHydratedReducedMotion': { useHydratedReducedMotion: () => false },
    './swapFlowAnimation': loadSource(`${withdraw}Presentation/swapFlowAnimation.ts`),
};
const transition = loadSource(`${withdraw}Presentation/WalletExecutionTransition.tsx`, motion);
const sections = loadSource(`${withdraw}Presentation/Page2Sections.tsx`, {
    ...motion,
    './WalletExecutionTransition': transition,
});
const network = { name: 'BASE_MAINNET', type: 'evm' };
const token = { symbol: 'USDC', contract: '0xtoken', supports_gasless_deposit: true, gasless_standard: 'eip3009' };
const wallet = { id: 'wallet', address: '0xsource', isActive: true, asSourceSupportedNetworks: [network.name] };
const account = { id: wallet.id, address: wallet.address, provider: {} };
const walletRequests = loadSource('../../../wallets/core/src/lib/walletConnect/walletRequestStore.ts');
const walletRequestImports = {
    '@layerswap/wallet-core': walletRequests,
    '../../Presentation/WalletRequestRecovery': loadSource(`${withdraw}Presentation/WalletRequestRecovery.tsx`, {
        '@layerswap/wallet-core': walletRequests,
    }),
};
const walletHooks = {
    '@/hooks/useWallet': { default: () => ({ wallets: [wallet], provider: { connectedWallets: [wallet] } }) },
    '@/context/swapAccounts': { useSelectedAccount: () => account },
};

test('switching gasless mode preserves the live execution lock while swap creation is pending', async () => {
    const root = createRoot(container);
    let resolveCreation;
    const creation = new Promise(resolve => { resolveCreation = resolve; });
    let creates = 0;
    let mounts = 0;
    let unmounts = 0;
    let viewProps;
    let execution;
    const errors = [];
    const swapBasicData = {
        source_network: network, destination_network: network,
        source_token: token, destination_token: { symbol: 'ETH' },
        requested_amount: '1', use_deposit_address: false,
    };
    const context = { swapBasicData, setSwapError: noop };
    const store = value => Object.assign(selector => selector(value), { getState: () => value });
    const stores = {
        useSwapTransactionStore: store({ swapTransactions: {}, stepTransactions: {}, pendingSubmissions: {}, setSwapTransaction: noop }),
        useGaslessAuthorizationStore: store({ authorizations: {} }),
        useDepositSignatureStore: store({ signatures: {}, removeDepositSignature: noop }),
    };
    const swapHooks = {
        useSwapDataState: () => context,
        useSwapDataUpdate: () => ({
            reportWalletActionFeedback: () => noop,
            createSwap: () => { creates++; return creation; },
            setSwapId: noop,
            startFreshSwapAttempt: noop,
            markWalletExecutionStarted: noop,
            setWalletActionExecuting: noop,
            acquireWalletExecution: () => noop,
            setSwapViewMounted: noop,
        }),
    };
    const { SendTransactionButton } = loadSource(`${withdraw}Wallet/Common/buttons.tsx`, {
        ...walletRequestImports,
        '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
        ...walletHooks,
        '@/context/callbackProvider': { useCallbacks: () => ({ onSwapLifecycle: noop }) },
        '@/lib/swapLifecycle': { lifecycleContextFromSwap: () => ({}) },
        '@/hooks/useTransferBlocked': { useTransferBlocked: noop },
        '@/hooks/useDepositActionPolling': loadDepositActionPolling({ default: class {} }, stores, swapHooks),
        '@/hooks/useClientLayoutEffect': { useClientLayoutEffect: React.useLayoutEffect },
        '@/helpers/swapProgress': { hasSwapExecutionProgress: () => false, hasUnacknowledgedWalletAction: () => false },
        '@/helpers/gasless': gasless,
        './isUserRejection': { isUserRejection: () => false },
        swr: { default: () => ({}), useSWRConfig: () => ({ mutate: noop }) },
        '@/components/utils/numbers': { isDiffByPercent: () => false },
        '@/components/Wallet/WalletModal': { useConnectModal: () => ({}) },
        '@/context/depositSettings': { useDepositSettings: () => ({}) },
        '@/context/settings': { useInitialSettings: () => ({}), useSettingsState: () => ({ networks: [network] }) },
        '@/context/swap': swapHooks,
        '@/context/withdrawalContext': { useWalletWithdrawalState: () => ({}) },
        '@/lib/apiClients/layerSwapApiClient': { default: class {} },
        '@/lib/balances/useBalance': { useBalance: () => ({}) },
        '@/lib/ErrorHandler': { ErrorHandler: error => errors.push(error) },
        '@/lib/fees': { resolvePriceImpactValues: noop },
        '@/lib/gases/useSWRGas': { default: () => ({}) },
        '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore },
        '@/stores/swapTransactionStore': stores,
        '../../Presentation/WalletActionsView': {
            SendTransactionView: props => {
                viewProps = props;
                return React.createElement('button', {
                    disabled: props.loading,
                    onClick: () => {
                        execution = props.gaslessUnavailable ? props.switchToStandard() : props.handleClick();
                    },
                }, props.loading ? 'Preparing swap' : 'Switch to standard transfer');
            },
        },
        './depositExecution': loadSource('helpers/depositActions.ts'),
    });
    function WalletController() {
        React.useEffect(() => { mounts++; return () => { unmounts++; }; }, []);
        return React.createElement(SendTransactionButton, { swapData: swapBasicData, refuel: false, onClick: noop });
    }
    const { default: SwapDetails } = loadSource(`${withdraw}SwapDetails.tsx`, {
        ...walletHooks,
        './Presentation/Page2Sections': sections,
        './Summary': { default: empty },
        './SwapQuoteDetails': { SwapQuoteDetails: empty },
        './Presentation/Page2Contained': { Page2Contained: childrenOnly },
        '@/components/Common/Sceletons': { SwapDetailsSceleton: empty },
        '@/components/Widget/Index': { Widget: Object.assign(childrenOnly, { Footer: childrenOnly }) },
        '@/context/callbackProvider': { useCallbacks: () => ({ onBackClick: noop, onSwapLifecycle: noop }) },
        '@/lib/swapLifecycle': { lifecycleContextFromSwap: () => ({}) },
        '@/context/swap': swapHooks,
        '@/hooks/useGaslessAuthorizationStatus': { useGaslessAuthorizationStatus: noop },
        '@/hooks/useResolvedSwapStatus': { useResolvedSwapStatus: () => ({ showWithdrawScreen: true }) },
        '@/hooks/useSwapRetry': { useSwapRetry: () => ({}) },
        './ManualWithdraw': { default: empty },
        './Presentation/RetryView': { RetryView: empty },
        './Processing': { default: empty },
        './Withdraw': { default: WalletController },
    });

    useGaslessPreferenceStore.getState().resetGaslessPreference();
    useGaslessPreferenceStore.getState().reportGaslessUnavailable('create');
    try {
        await act(async () => root.render(React.createElement(SwapDetails, { type: 'contained' })));
        await act(async () => container.querySelector('button').click());
        assert.equal(useGaslessPreferenceStore.getState().gaslessEnabled, false);
        assert.equal(creates, 1);
        assert.equal(mounts, 1, 'mode changes must preserve the executing controller');
        assert.equal(unmounts, 0);
        assert.equal(container.querySelector('button').disabled, true);
        await act(() => viewProps.handleClick());
        assert.equal(creates, 1, 'the live execution lock rejects another invocation');
        await act(async () => { resolveCreation(undefined); await execution; });
        assert.equal(errors.length, 1, 'the deferred response is handled by the original controller');
        assert.equal(creates, 1, 'a failed creation waits for an explicit retry');
    } finally {
        resolveCreation(undefined);
        if (execution) await act(async () => execution);
        await act(() => root.unmount());
        useGaslessPreferenceStore.getState().resetGaslessPreference();
    }
});

for (const [label, depositActions, compactDuringExecution] of [
    ['legacy transfer', [{ type: 'transfer' }], false],
    ['named deposit', [{ type: 'transfer', step: 'deposit', status: 'action_required' }], false],
    ['single signature', [{ type: 'sign', step: 'sign', status: 'action_required' }], false],
    ['sign and publish', [{ step: 'sign', status: 'action_required' }, { step: 'publish', status: 'waiting' }], true],
    ['native publish', [{ type: 'transfer', step: 'publish', status: 'action_required' }], true],
]) {
    test(`same-network ${label} keeps the full quote until its progress panel starts`, async () => {
        const root = createRoot(container);
        const context = {
            depositActionsResponse: depositActions,
            quote: { destination_token: token },
            swapBasicData: {
                source_network: network, destination_network: network,
                source_token: token, destination_token: token,
                use_deposit_address: false,
            },
        };
        let showWithdrawScreen = true;
        const { default: SwapDetails } = loadSource(`${withdraw}SwapDetails.tsx`, {
            ...walletHooks,
            './Presentation/Page2Sections': sections,
            './Summary': { default: empty },
            './SwapQuoteDetails': {
                SwapQuoteDetails: ({ compact }) => React.createElement('button', { 'data-quote-details': true, hidden: compact }, 'See details'),
            },
            './Presentation/Page2Contained': { Page2Contained: childrenOnly },
            '@/components/Common/Sceletons': { SwapDetailsSceleton: empty },
            '@/components/Widget/Index': { Widget: Object.assign(childrenOnly, { Footer: childrenOnly }) },
            '@/context/callbackProvider': { useCallbacks: () => ({ onBackClick: noop, onSwapLifecycle: noop }) },
            '@/lib/swapLifecycle': {},
            '@/context/swap': { useSwapDataState: () => context, useSwapDataUpdate: () => ({ setSwapViewMounted: noop }) },
            '@/hooks/useGaslessAuthorizationStatus': { useGaslessAuthorizationStatus: noop },
            '@/hooks/useResolvedSwapStatus': { useResolvedSwapStatus: () => ({ showWithdrawScreen }) },
            '@/hooks/useSwapRetry': { useSwapRetry: () => ({}) },
            './ManualWithdraw': { default: empty },
            './Presentation/RetryView': { RetryView: empty },
            './Processing': { default: empty },
            './Withdraw': { default: empty },
        });
        const render = () => act(() => root.render(React.createElement(SwapDetails, { type: 'contained' })));
        try {
            await render();
            const details = container.querySelector('[data-quote-details]');
            assert.equal(details.hidden, false);
            context.swapId = 'awaiting-critical-confirmation';
            await render();
            assert.equal(container.querySelector('[data-quote-details]'), details);
            assert.equal(details.hidden, false, 'assigning a swap id does not hide the quote during confirmation');
            context.swapDetails = { id: context.swapId };
            await render();
            assert.equal(details.hidden, false, 'receiving created-swap details is not wallet execution');
            assert.equal(container.querySelector('[data-quote-layout]').dataset.quoteLayout, 'separate');
            context.walletExecutionStarted = true;
            await render();
            assert.equal(container.querySelector('[data-quote-details]'), details, 'starting execution preserves the quote');
            assert.equal(details.hidden, compactDuringExecution, 'opening the wallet alone must not compact ordinary transfers');
            assert.equal(container.querySelector('[data-quote-layout]').dataset.quoteLayout, compactDuringExecution ? 'attached' : 'separate');
            context.walletExecutionStarted = false;
            await render();
            assert.equal(details.hidden, false, 'a fresh attempt restores the full quote');
            assert.equal(container.querySelector('[data-quote-layout]').dataset.quoteLayout, 'separate');
            showWithdrawScreen = false;
            await render();
            assert.equal(details.hidden, true);
            assert.equal(container.querySelector('[data-quote-layout]').dataset.quoteLayout, 'attached');
        } finally {
            await act(() => root.unmount());
        }
    });
}

test('live recipient visibility preserves disconnected destinations and respects recorded or selected senders', async () => {
    const root = createRoot(container);
    let selectedAccount;
    let showDestinationAddress = true;
    const source = '0x11111111111111111111111111111111111111abcd';
    const other = '0x2222222222222222222222222222222222222222';
    const swapBasicData = {
        source_network: network, destination_network: network,
        source_token: token, destination_token: { symbol: 'ETH' },
        requested_amount: '1', use_deposit_address: false,
        destination_address: source,
    };
    const context = {
        swapBasicData, swapId: 'existing-swap',
        swapDetails: { source_address: source.toUpperCase() },
        quote: { source_network: network },
    };
    const { QuoteSummaryView } = loadSource(`${withdraw}Presentation/QuoteSummaryView.tsx`, {
        ...motion,
        '@/lib/address/Address': addressModule,
        '@/components/Common/NumFlowWithFallback': { default: empty },
        '@/components/Common/RecipientAddressView': {
            RecipientAddressView: ({ address }) => React.createElement('span', { 'data-recipient': true }, address),
        },
        'lucide-react': { ChevronDown: empty },
    });
    const { SummaryRow } = loadSource(`${fees}SwapQuote/SummaryRow.tsx`, {
        '@/components/Input/Address/AddressPicker/AddressWithIcon': { ExtendedAddress: empty },
        '@/context/depositSettings': { useDepositSettings: () => ({ showDestinationAddress }) },
        '@/context/settings': { useInitialSettings: () => ({}) },
        '@/lib/address/Address': { Address: { isValid: () => false } },
        '@/stores/addressBookStore': { useAddressName: noop },
        '..': { DetailsButton: empty },
        '../Slippage': { Slippage: empty },
        './DetailedEstimates': { GasFee: empty },
        '../../../Withdraw/Presentation/QuoteSummaryView': { QuoteSummaryView },
    });
    const liveWalletHooks = {
        '@/hooks/useWallet': { default: () => ({ wallets: [] }) },
        '@/context/swapAccounts': { useSelectedAccount: () => selectedAccount },
    };
    const quoteComponent = loadSource(`${fees}SwapQuote/index.tsx`, {
        ...liveWalletHooks,
        '@/lib/address/Address': {},
        '../../../Withdraw/Presentation/QuoteView': { QuoteView: ({ summary }) => summary },
        './DetailedEstimates': { DetailedEstimates: empty },
        './SummaryRow': { SummaryRow },
    });
    const quoteDetails = loadSource(`${withdraw}SwapQuoteDetails.tsx`, {
        '@/context/swap': { useSwapDataState: () => context },
        '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
        '../Form/FeeDetails/SwapQuote': quoteComponent,
        './Presentation/QuoteAvailabilityView': { QuoteAvailabilityView: childrenOnly },
    });
    const { default: SwapDetails } = loadSource(`${withdraw}SwapDetails.tsx`, {
        ...liveWalletHooks,
        './Presentation/Page2Sections': sections,
        './Summary': { default: empty },
        './SwapQuoteDetails': quoteDetails,
        './Presentation/Page2Contained': { Page2Contained: childrenOnly },
        '@/components/Common/Sceletons': { SwapDetailsSceleton: empty },
        '@/components/Widget/Index': { Widget: Object.assign(childrenOnly, { Footer: childrenOnly }) },
        '@/context/callbackProvider': { useCallbacks: () => ({ onBackClick: noop, onSwapLifecycle: noop }) },
        '@/lib/swapLifecycle': {},
        '@/context/swap': { useSwapDataState: () => context, useSwapDataUpdate: () => ({
            reportWalletActionFeedback: () => noop, setSwapViewMounted: noop }) },
        '@/hooks/useGaslessAuthorizationStatus': { useGaslessAuthorizationStatus: noop },
        '@/hooks/useResolvedSwapStatus': { useResolvedSwapStatus: () => ({ showWithdrawScreen: !context.swapDetails }) },
        '@/hooks/useSwapRetry': { useSwapRetry: () => ({}) },
        './ManualWithdraw': { default: empty },
        './Presentation/RetryView': { RetryView: empty },
        './Processing': { default: empty },
        './Withdraw': { default: empty },
    });
    const render = () => act(() => root.render(React.createElement(SwapDetails, { type: 'contained' })));
    const recipient = () => container.querySelector('[data-recipient]');
    try {
        await render();
        assert.equal(recipient(), null, 'same-address receipt is hidden before the wallet restores');
        selectedAccount = { address: source };
        await render();
        assert.equal(recipient(), null, 'restoring the wallet does not change the row');
        selectedAccount = { address: other };
        await render();
        assert.equal(recipient(), null, 'switching wallets cannot change an existing receipt');

        context.swapDetails = { source_address: other };
        selectedAccount = undefined;
        await render();
        const differentRecipient = recipient();
        assert.equal(differentRecipient?.textContent, source, 'different recipient shows immediately');
        selectedAccount = { address: source };
        await render();
        assert.equal(recipient(), differentRecipient, 'reconnecting the recipient wallet cannot hide the row');

        context.swapDetails = {};
        selectedAccount = undefined;
        await render();
        assert.equal(recipient()?.textContent, source, 'the known destination stays visible while the sender is unknown');
        selectedAccount = { address: source };
        await render();
        assert.equal(recipient(), null, 'restoring the same account must not flash Send to');

        context.swapDetails = undefined;
        context.swapId = undefined;
        await render();
        assert.equal(recipient(), null, 'before creating a swap, the selected account is used');

        context.swapId = 'just-created';
        context.swapDetails = { id: 'just-created' };
        await render();
        assert.equal(recipient(), null, 'creation must not reveal Send to when the API omits the sender');
        selectedAccount = { address: other };
        await render();
        assert.equal(recipient()?.textContent, source, 'a different selected sender reveals the destination');
        context.swapDetails = { id: 'just-created', source_address: source };
        await render();
        assert.equal(recipient(), null, 'the recorded sender takes precedence over the connected wallet');

        context.swapDetails = undefined;
        context.swapId = undefined;
        selectedAccount = { address: other };
        await render();
        assert.equal(recipient()?.textContent, source, 'new swaps follow intentional account changes');
        showDestinationAddress = false;
        await render();
        assert.equal(recipient(), null, 'deposit settings still control recipient visibility');
    } finally {
        await act(() => root.unmount());
    }
});

test('compact quote controls retain their nodes and cached values without gas or NFT refreshes', async t => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const root = createRoot(container);
    const requests = [];
    const nftRequests = [];
    const balanceStore = loadSource('stores/balanceStore.ts', {
        zustand: coreRequire('zustand'),
        'zustand/middleware': coreRequire('zustand/middleware'),
        '../lib/resolvers/resolverService': { resolverService: {
            getBalanceResolver: () => assert.fail('Quote controls must reuse cached balances'),
        } },
    });
    balanceStore.useBalanceStore.setState({ balances: {
        [balanceStore.getKey(account.address, network.name)]: {
            status: 'success', data: { balances: [{ network: network.name, token: token.symbol, amount: 1 }] },
        },
    } });
    const gasHook = loadSource('lib/gases/useSWRGas.tsx', {
        swr: { default: useSWR },
        '../../stores/balanceStore': balanceStore,
        '../resolvers/resolverService': { resolverService: { getGasResolver: () => ({
            getGas: async args => { requests.push(args); return { gas: 0.01, token: { asset: 'ETH' } }; },
        }) } },
    });
    const nftHook = loadSource('lib/nft/useSWRNftBalance.tsx', {
        swr: { default: useSWR },
        '../resolvers/resolverService': { resolverService: { getNftResolver: () => ({
            getBalance: async args => { nftRequests.push(args); return 1; },
        }) } },
    });
    const shared = {
        ...walletHooks,
        '@/helpers/gasless': gasless,
        '@/helpers/tokenHelper': { resolveTokenUsdPrice: () => 100 },
        '@/lib/gases/useSWRGas': gasHook,
        '@/lib/nft/useSWRNftBalance': nftHook,
        '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore },
        '@/components/Input/Address/AddressPicker/AddressWithIcon': { ExtendedAddress: empty },
        '@/lib/address/Address': { Address: { isValid: () => false } },
    };
    const gasFees = loadSource(`${fees}SwapQuote/DetailedEstimates.tsx`, {
        ...shared,
        './GasFeeView': { GasFeeView: ({ gas }) => React.createElement('span', { 'data-gas': true }, gas) },
        './DetailedEstimatesView': {
            DetailedEstimatesView: ({ showReward }) => React.createElement('span', { 'data-reward-details': showReward }),
        },
        '../Slippage': { Slippage: empty },
    });
    const details = loadSource(`${fees}index.tsx`, {
        ...shared,
        '../../Withdraw/Presentation/ManualQuoteView': { ManualQuoteView: empty },
        '../../Withdraw/Presentation/QuoteDetailsSummary': {
            QuoteDetailsSummary: ({ gasFeeInUsd, showReward }) => React.createElement('span', {
                'data-details': true, 'data-reward-summary': showReward,
            }, gasFeeInUsd),
        },
        './SwapQuote/DetailedEstimates': gasFees,
    });
    const { SummaryRow } = loadSource(`${fees}SwapQuote/SummaryRow.tsx`, {
        ...shared,
        '@/context/depositSettings': { useDepositSettings: () => ({ showDestinationAddress: false }) },
        '@/context/settings': { useInitialSettings: () => ({}) },
        '@/stores/addressBookStore': { useAddressName: noop },
        '..': details,
        '../Slippage': { Slippage: empty },
        './DetailedEstimates': gasFees,
        '../../../Withdraw/Presentation/QuoteSummaryView': loadSource(`${withdraw}Presentation/QuoteSummaryView.tsx`, {
            ...motion,
            '@/lib/address/Address': addressModule,
            '@/components/Common/NumFlowWithFallback': { default: empty },
            '@/components/Common/RecipientAddressView': { RecipientAddressView: empty },
            'lucide-react': { ChevronDown: empty },
        }),
    });
    const { default: SwapQuote } = loadSource(`${fees}SwapQuote/index.tsx`, {
        ...shared,
        './SummaryRow': { SummaryRow },
        './DetailedEstimates': gasFees,
        '../../../Withdraw/Presentation/QuoteView': {
            // Keep the detail body mounted to cover the accordion's exit animation.
            QuoteView: ({ summary, details }) => React.createElement(React.Fragment, null, summary, details),
        },
    });
    const cache = new Map();
    let onFocus;
    const config = {
        provider: () => cache,
        dedupingInterval: 0,
        focusThrottleInterval: 0,
        initFocus: callback => { onFocus = callback; return noop; },
    };
    const view = compact => React.createElement(SWRConfig, { value: config }, React.createElement(SwapQuote, {
        compact,
        swapValues: { from: network, fromAsset: token, to: network, destination_address: '0xrecipient', amount: '1' },
        quote: {
            quote: { source_network: network },
            reward: { campaign_type: 'for_nft_holders', nft_contract_address: '0xnft' },
        },
    }));
    const tick = async ms => act(async () => { t.mock.timers.tick(ms); });
    try {
        await act(async () => root.render(view(true)));
        await tick(60_000);
        assert.equal(requests.length, 0, 'initially compact quotes do not request gas');
        assert.equal(nftRequests.length, 0, 'initially compact quotes do not request NFT eligibility');
        await act(async () => root.render(view(false)));
        await act(async () => container.querySelector('[data-page2-quote-disclosure]').click());
        assert.equal(requests.length, 1, 'gas controls share one estimate for the quote amount');
        assert.equal(requests[0].amount, 1);
        assert.ok(nftRequests.length > 0, 'expanded quotes request NFT eligibility');
        const nftRequestsBeforeCollapse = nftRequests.length;
        const gasNode = container.querySelector('[data-gas]');
        const detailsNode = container.querySelector('[data-details]');
        const rewardNode = container.querySelector('[data-reward-details]');
        assert.equal(gasNode.textContent, '0.01');
        assert.equal(detailsNode.dataset.rewardSummary, 'true');
        assert.equal(rewardNode.dataset.rewardDetails, 'true');
        await act(async () => root.render(view(true)));
        await tick(120_000);
        await act(async () => onFocus());
        await tick(10);
        assert.equal(requests.length, 1, 'compact controls stop interval and focus revalidation');
        assert.equal(nftRequests.length, nftRequestsBeforeCollapse, 'both hidden reward lookups stop interval and focus revalidation');
        assert.equal(container.querySelector('[data-gas]'), gasNode);
        assert.equal(container.querySelector('[data-details]'), detailsNode);
        assert.equal(gasNode.textContent, '0.01', 'cached content remains available during collapse');
        assert.equal(container.querySelector('[data-reward-details]'), rewardNode);
        assert.equal(detailsNode.dataset.rewardSummary, 'true', 'cached reward eligibility remains available during collapse');
        assert.equal(rewardNode.dataset.rewardDetails, 'true');
        await act(async () => root.render(view(false)));
        const beforeRefresh = requests.length;
        const beforeNftRefresh = nftRequests.length;
        await tick(60_000);
        assert.ok(requests.length > beforeRefresh, 'expanding restores gas refreshes');
        assert.ok(nftRequests.length > beforeNftRefresh, 'expanding restores NFT eligibility refreshes');
    } finally {
        await act(() => root.unmount());
        t.mock.timers.reset();
    }
});

function createSwapHistoryHarness(fetcher, { onCreate, selectedAccount } = {}) {
    const api = {
        default: class {
            fetcher = fetcher;
            CreateSwapAsync = onCreate;
            GetDepositActionsAsync = (id, sourceAddress) => {
                const query = sourceAddress ? `?source_address=${encodeURIComponent(sourceAddress)}` : '';
                return fetcher(`/swaps/${id}/deposit_actions${query}`);
            };
            GetTransactionStatus = async () => ({ data: { status: 'pending' } });
            SwapCatchup = async () => {};
        },
        TransactionType: { Input: 'input', Output: 'output', Refuel: 'refuel', Refund: 'refund' },
        BackendTransactionStatus: { Completed: 'completed', Pending: 'pending', Failed: 'failed' },
        TransactionStatus: { Completed: 'completed', Pending: 'pending', Failed: 'failed' },
    };
    const widgetTypes = loadSource('../../types/src/SwapStatus.ts');
    const progressTypes = loadSource(`${withdraw}Processing/types.ts`);
    const rangeErrors = loadSource('Models/RangeError.ts');
    const formatTime = loadSource('components/utils/formatTime.ts');
    const phases = loadSource('components/utils/resolveSwapPhase.ts', {
        './swapPhase': loadSource('components/utils/swapPhase.ts'),
        '@layerswap/widget-types': widgetTypes,
        '../../lib/apiClients/layerSwapApiClient': api,
        '../../Models/RangeError': rangeErrors,
        '../Pages/Swap/Withdraw/Processing/types': progressTypes,
        './formatTime': formatTime,
    });
    const shared = {
        '@/lib/apiClients/layerSwapApiClient': api,
        '@/components/utils/resolveSwapPhase': phases,
        '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
        '@/components/utils/RoundDecimals': loadSource('components/utils/RoundDecimals.ts'),
        './TransferStatusHeader': loadSource(`${withdraw}Presentation/TransferStatusHeader.tsx`, {
            ...motion,
            './StepText': { stepTextTransition: {} },
            '../Processing/gauge': { Gauge: empty },
        }),
        '../Processing/types': progressTypes,
        '../Processing/StepsComponent': {
            StepsPanel: childrenOnly,
            default: ({ steps }) => React.createElement('ol', null, steps.map(step =>
                React.createElement('li', { key: step.index, 'data-status': step.status }, step.name,
                    step.explorerUrl && React.createElement('a', { href: step.explorerUrl, 'aria-label': 'View transaction' })))),
        },
    };
    shared['./ProgressPanelView'] = loadSource(`${withdraw}Presentation/ProgressPanelView.tsx`, {
        ...shared, 'framer-motion': motion['framer-motion'],
    });
    const workflow = loadSource(`${withdraw}Presentation/DepositWorkflowView.tsx`, {
        ...shared,
    });
    const walletProgress = loadSource(`${withdraw}Presentation/walletProgress.tsx`, {
        ...shared, './DepositWorkflowView': workflow,
        '../messages/Message': { WalletMessageDetails: childrenOnly },
    });
    const { ProcessingView } = loadSource(`${withdraw}Presentation/ProcessingView.tsx`, {
        ...shared,
        '@layerswap/widget-types': widgetTypes,
        '@/Models/RangeError': rangeErrors,
        '@/lib/address/explorerUrl': loadSource('lib/address/explorerUrl.ts'),
        '@/components/utils/ShortenString': { default: value => value },
        'lucide-react': { CircleCheck: empty, Undo2: empty },
        './DepositWorkflowView': workflow,
        './walletProgress': walletProgress,
    });
    const pollingPolicy = loadSource('lib/swapPollingPolicy.ts', {
        '@layerswap/widget-types': widgetTypes,
        '@/components/utils/formatTime': formatTime,
    });
    const stores = loadSource('stores/swapTransactionStore.tsx', {
        zustand: coreRequire('zustand'),
        'zustand/middleware': coreRequire('zustand/middleware'),
        '@layerswap/utils/common': { browserOnlyMiddleware },
    });
    stores.useSwapTransactionStore.setState({ swapTransactions: {}, stepTransactions: {}, pendingSubmissions: {} });
    stores.useGaslessAuthorizationStore.setState({ authorizations: {} });
    stores.useDepositSignatureStore.setState({ signatures: {} });
    const execution = loadSource('lib/swapExecution.ts', {
        '@/stores/swapTransactionStore': stores,
        '@/components/utils/resolveSwapFlow': { resolveSwapFlow },
        '@/lib/apiClients/layerSwapApiClient': api,
        '@/helpers/atomicBatch': loadSource('helpers/atomicBatch.ts'),
    });
    const polling = loadSource('hooks/useSwapPolling.ts', {
        swr: { default: useSWR },
        '@/lib/apiClients/layerSwapApiClient': api,
        '@/lib/swapPollingPolicy': pollingPolicy,
        '@/lib/swapExecution': execution,
    });
    const context = loadSource('context/swap.tsx', {
        '@/lib/swapExecution': execution,
        '@layerswap/widget-types': widgetTypes,
        '@/components/utils/formatTokenAmount': loadSource('components/utils/formatTokenAmount.ts'),
        '@/helpers/depository': { shouldUseDepository: () => false },
        '@/helpers/swapProgress': loadSource('helpers/swapProgress.ts', {
            '@layerswap/widget-types': widgetTypes,
            '@/lib/apiClients/layerSwapApiClient': api,
            './gasless': gasless,
        }),
        '@/lib/preparePresetAmount': { preparePresetAmount: async values => values.amount },
        '@/hooks/useSwapPolling': polling,
        '@/hooks/useSwapStatusNotification': { useSwapStatusNotification: noop },
        '@/hooks/useGaslessAuthorization': { useGaslessAuthorization: () => ({}) },
        '@/hooks/useGaslessAuthorizationStatus': { useGaslessAuthorizationStatus: () => undefined },
        './depositSettings': { useDepositSettings: () => ({}) },
        '@/lib/swapLifecycle': { lifecycleContextFromForm: () => ({}) },
        '@/lib/swapCreation': loadSource('lib/swapCreation.ts', {
            '@layerswap/widget-types': { getErrorOccurrenceId: noop },
            '@/lib/ErrorHandler': { ErrorHandler: error => assert.fail(error.message) },
            './swapLifecycle': { lifecycleErrorDetails: () => ({}) },
        }),
        ...walletHooks,
        '@/lib/apiClients/layerSwapApiClient': api,
        '@/components/utils/resolveSwapPhase': phases,
        swr: { default: useSWR, useSWRConfig },
        './settings': { useInitialSettings: () => ({ swapId: 'first' }), useSettingsState: () => ({ networks: [network] }) },
        './swapAccounts': { useSelectedAccount: (_, name) => name === network.name ? selectedAccount : undefined },
        './callbackProvider': { useCallbacks: () => ({ onSwapCreate: noop, onSwapLifecycle: noop }) },
        '@/hooks/useFee': { transformSwapDataToQuoteArgs: noop, useQuoteData: () => ({}) },
        '@/stores/recentRoutesStore': { useRecentNetworksStore: () => noop },
        '@/stores/swapRouteHistoryStore': { recordSwapRouteHistory: noop },
        '@/stores/slippageStore': { useSlippageStore: { getState: () => ({}) } },
        '@/lib/address/Address': { Address: { equals: (left, right) => left === right } },
        '@/stores': stores,
        '@/stores/swapTransactionStore': stores,
        '@/stores/contractAddressStore': { useContractAddressStore: () => ({}) },
        '@/hooks/useExtendedSwapDisplay': { useExtendedSwapData: noop },
        '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore },
        '@/helpers/gasless': gasless,
        '@/helpers/depositActions': shared['@/helpers/depositActions'],
        '@/lib/extendedRoutes/registry': { resolveExtendedRoutePlan: () => undefined },
        '@/lib/extendedRoutes/transforms': {},
        '@/stores/extendedRoutesStore': {},
        '@/helpers/swapFlow': loadSource('helpers/swapFlow.ts'),
    });
    const harness = { Provider: context.SwapDataProvider, context, api, stores };
    harness.Completion = function Completion() {
        harness.state = context.useSwapDataState();
        harness.update = context.useSwapDataUpdate();
        const { swapBasicData, swapDetails, depositActionsResponse, flow, quote, walletExecutionStarted, walletActionFeedback } = harness.state;
        const stepTransactions = stores.useSwapTransactionStore(state => swapDetails ? state.stepTransactions[swapDetails.id] : undefined);
        return swapDetails && React.createElement(ProcessingView, {
            swapBasicData, swapDetails, depositActions: depositActionsResponse, flow, quote,
            walletProgress: { walletExecutionStarted, loading: walletActionFeedback?.loading, actionStateText: walletActionFeedback?.actionStateText },
            stepTransactions,
            resolved: harness.state.resolved,
            transactionHash: swapDetails.transactions.find(tx => tx.type === 'input')?.transaction_hash,
        });
    };
    return harness;
}

test('a prepared atomic swap shows progress only after wallet execution starts', async () => {
    const root = createRoot(container);
    const harness = createSwapHistoryHarness(async key => key.includes('/deposit_actions')
        ? { data: [{ type: 'send_calls', step: 'publish', status: 'action_required', calls: [] }] }
        : { data: { swap: {
            id: 'first', status: 'user_transfer_pending', requested_amount: 100,
            source_network: network, destination_network: network,
            source_token: token, destination_token: token,
            use_deposit_address: false, transactions: [],
        }, quote: { destination_token: token } } });
    try {
        await act(async () => root.render(React.createElement(SWRConfig, {
            value: { provider: () => new Map(), revalidateOnFocus: false, revalidateOnReconnect: false },
        }, React.createElement(harness.Provider, null, React.createElement(harness.Completion)))));
        assert.equal(harness.state.walletExecutionStarted, false);
        assert.doesNotMatch(container.textContent, /Swap in progress/);
        assert.equal(container.querySelectorAll('li').length, 0);
        await act(() => {
            harness.update.reportWalletActionFeedback({
                swapId: 'first', loading: true, actionStateText: 'Preparing swap…',
            });
        });
        assert.equal(harness.state.flow.compactQuote, false);
        assert.doesNotMatch(container.textContent, /Swap in progress/, 'preparation cannot reveal progress before the quote compacts');
        await act(() => {
            harness.update.markWalletExecutionStarted('first');
            harness.update.reportWalletActionFeedback({
                swapId: 'first', loading: true, actionStateText: 'Confirm in your wallet',
            });
        });
        assert.equal(harness.state.flow.compactQuote, true);
        assert.match(container.textContent, /Swap in progress/);
        assert.match(container.textContent, /Confirm swap/);
        assert.equal(container.querySelectorAll('li').length, 2);
    } finally {
        await act(() => root.unmount());
    }
});

for (const [kind, actions, compactsBeforeSubmission] of [
    ['wallet-transfer', [{ type: 'transfer' }], false],
    ['unresolved', [{ step: 'sign', status: 'action_required' }], false],
    ['frontend-swap', [{ step: 'sign', status: 'action_required' }, { step: 'publish', status: 'waiting' }], true],
    ['atomic-batch', [{ type: 'send_calls', step: 'publish', status: 'action_required', calls: [] }], true],
    ['gasless-deposit', [{ step: 'sign', signing_standard: 'permit2', status: 'action_required' }], false],
]) {
    test(`the live provider owns ${kind} identity through confirmation, broadcast and retry`, async () => {
        const root = createRoot(container);
        const harness = createSwapHistoryHarness(async key => key.includes('/deposit_actions')
            ? { data: actions }
            : { data: { swap: {
                id: 'first', status: 'user_transfer_pending', requested_amount: 100,
                source_network: network, destination_network: network,
                source_token: token, destination_token: token,
                use_deposit_address: false, transactions: [],
            }, quote: { destination_token: token } } });
        function Probe() {
            harness.state = harness.context.useSwapDataState();
            harness.update = harness.context.useSwapDataUpdate();
            return null;
        }
        const config = { provider: () => new Map(), revalidateOnFocus: false, revalidateOnReconnect: false };
        try {
            await act(async () => root.render(React.createElement(SWRConfig, { value: config },
                React.createElement(harness.Provider, null, React.createElement(Probe)))));
            assert.equal(harness.state.flow.kind, kind);
            assert.equal(harness.state.flow.compactQuote, false);
            await act(async () => harness.update.markWalletExecutionStarted('first'));
            assert.equal(harness.state.flow.compactQuote, compactsBeforeSubmission);
            await act(async () => harness.stores.useSwapTransactionStore.getState().setSwapTransaction('first', '0xsubmitted'));
            assert.equal(harness.state.flow.kind, kind, 'submission changes phase, not execution identity');
            assert.equal(harness.state.flow.compactQuote, true);
            assert.equal(harness.state.resolved.showWithdrawScreen, false);
            await act(async () => useGaslessPreferenceStore.getState().setGaslessEnabled(false));
            assert.equal(harness.state.flow.kind, kind, 'the next form preference cannot reclassify an active swap');
            await act(async () => harness.update.startFreshSwapAttempt());
            assert.equal(harness.state.flow.kind, 'unresolved', 'a new attempt cannot inherit the previous execution lane');
            assert.equal(harness.state.flow.compactQuote, false);
        } finally {
            await act(async () => root.unmount());
            useGaslessPreferenceStore.getState().resetGaslessPreference();
        }
    });
}

test('the live provider retains batch identity through status-only responses and resets it for a new swap', async () => {
    const root = createRoot(container);
    let actions = [{ type: 'send_calls', step: 'publish', status: 'action_required', calls: [] }];
    const harness = createSwapHistoryHarness(async key => key.includes('/deposit_actions')
        ? { data: actions }
        : { data: { swap: {
            id: key.split('/')[2].split('?')[0], status: 'user_transfer_pending', requested_amount: 100,
            source_network: network, destination_network: network,
            source_token: token, destination_token: token,
            use_deposit_address: false, transactions: [],
        }, quote: { destination_token: token } } });
    function Probe() {
        harness.state = harness.context.useSwapDataState();
        harness.update = harness.context.useSwapDataUpdate();
        return null;
    }
    const config = { provider: () => new Map(), revalidateOnFocus: false, revalidateOnReconnect: false };
    try {
        await act(async () => root.render(React.createElement(SWRConfig, { value: config },
            React.createElement(harness.Provider, null, React.createElement(Probe)))));
        assert.equal(harness.state.flow.kind, 'atomic-batch');
        for (const status of ['pending', 'completed', 'failed']) {
            actions = [{ step: 'publish', status }];
            await act(async () => harness.update.mutateDepositActions());
            assert.equal(harness.state.flow.kind, 'atomic-batch', status);
            assert.equal(harness.state.flow.evidence, 'atomic-transaction', 'the stored kind identifies the rail');
        }
        actions = undefined;
        await act(async () => harness.update.mutateDepositActions());
        assert.equal(harness.state.flow.kind, 'atomic-batch', 'missing history does not erase confirmed identity');

        await act(async () => harness.update.startFreshSwapAttempt());
        assert.equal(harness.state.flow.kind, 'unresolved');
        actions = [{ step: 'publish', status: 'completed' }];
        await act(async () => harness.update.setSwapId('second'));
        assert.equal(harness.state.flow.kind, 'unresolved', 'another swap cannot inherit atomic identity');
        assert.equal(harness.state.flow.evidence, 'ambiguous-publication');
    } finally {
        await act(async () => root.unmount());
    }
});

for (const [kind, initialActions] of [
    ['wallet-transfer', [{ type: 'transfer', step: 'deposit', status: 'action_required' }]],
    ['frontend-swap', [{ type: 'sign', step: 'sign', status: 'action_required' }, { step: 'publish', status: 'waiting' }]],
    ['atomic-batch', [{ type: 'send_calls', step: 'publish', status: 'action_required', calls: [] }]],
    ['gasless-deposit', [{ type: 'sign', step: 'sign', signing_standard: 'permit2', status: 'action_required' }]],
]) {
    test(`the live provider restores ${kind} after reload without action history or a submitted transaction`, async () => {
        let actions = initialActions;
        const harness = createSwapHistoryHarness(async key => key.includes('/deposit_actions')
            ? { data: actions }
            : { data: { swap: {
                id: 'first', status: 'user_transfer_pending', requested_amount: 100,
                source_network: network, destination_network: network,
                source_token: token, destination_token: token,
                use_deposit_address: false, transactions: [],
            } } });
        function Probe() { harness.state = harness.context.useSwapDataState(); return null; }
        const render = root => act(async () => root.render(React.createElement(SWRConfig, {
            value: { provider: () => new Map(), revalidateOnFocus: false, revalidateOnReconnect: false },
        }, React.createElement(harness.Provider, null, React.createElement(Probe)))));
        let root = createRoot(container);
        try {
            await render(root);
            assert.equal(harness.state.flow.kind, kind);
            assert.deepEqual(harness.stores.useSwapTransactionStore.getState().swapTransactions.first, { kind });
            const saved = localStorage.getItem('swapTransactions');
            await act(() => root.unmount());
            const store = harness.stores.useSwapTransactionStore;
            store.setState(store.getInitialState(), true);
            localStorage.setItem('swapTransactions', saved);
            await store.persist.rehydrate();
            actions = undefined;
            root = createRoot(container);
            await render(root);
            assert.equal(harness.state.flow.kind, kind);
            assert.equal(harness.state.resolved.phase, 'awaiting_user_deposit', 'restored identity does not submit the swap');
            assert.equal(harness.state.resolved.showWithdrawScreen, true);
        } finally {
            await act(() => root.unmount());
        }
    });
}

test('switching off gasless after rejection keeps a sign-only quote expanded through the new attempt', async () => {
    const root = createRoot(container);
    const harness = createSwapHistoryHarness(async key => key.includes('/deposit_actions')
        ? { data: [{ type: 'sign', step: 'sign', status: 'action_required' }] }
        : { data: { swap: {
            id: 'first', status: 'user_transfer_pending', requested_amount: 100,
            source_network: network, destination_network: network,
            source_token: token, destination_token: { asset: 'ETH', decimals: 18 },
            use_deposit_address: false, transactions: [],
        } } });
    let rejected = false;
    const { default: SwapDetails } = loadSource(`${withdraw}SwapDetails.tsx`, {
        ...walletHooks,
        './Presentation/Page2Sections': sections,
        '@/helpers/swapFlow': loadSource('helpers/swapFlow.ts'),
        '@/helpers/gasless': gasless,
        '@/stores/swapTransactionStore': harness.stores,
        '@/hooks/useIsGaslessActive': { useIsGaslessActive: () => useGaslessPreferenceStore(state => state.gaslessEnabled) },
        './Summary': { default: empty },
        './SwapQuoteDetails': {
            SwapQuoteDetails: ({ compact }) => React.createElement('button', { 'data-quote-details': true, hidden: compact }, 'See details'),
        },
        './Presentation/Page2Contained': { Page2Contained: childrenOnly },
        '@/components/Common/Sceletons': { SwapDetailsSceleton: empty },
        '@/components/Widget/Index': { Widget: Object.assign(childrenOnly, { Footer: childrenOnly }) },
        '@/context/callbackProvider': { useCallbacks: () => ({ onBackClick: noop, onSwapLifecycle: noop }) },
        '@/lib/swapLifecycle': {},
        '@/context/swap': harness.context,
        '@/hooks/useGaslessAuthorizationStatus': { useGaslessAuthorizationStatus: noop },
        '@/hooks/useResolvedSwapStatus': { useResolvedSwapStatus: () => harness.context.useSwapDataState().resolved },
        '@/hooks/useSwapRetry': { useSwapRetry: () => ({}) },
        './ManualWithdraw': { default: empty },
        './Presentation/RetryView': { RetryView: empty },
        './Processing': { default: empty },
        './Withdraw': { default: () => rejected ? 'Signing rejected. Try again' : null },
    });
    function Screen() {
        harness.state = harness.context.useSwapDataState();
        harness.update = harness.context.useSwapDataUpdate();
        return React.createElement(SwapDetails, { type: 'contained' });
    }
    const config = { provider: () => new Map(), revalidateOnFocus: false, revalidateOnReconnect: false };
    const render = () => act(async () => root.render(React.createElement(SWRConfig, { value: config },
        React.createElement(harness.Provider, null, React.createElement(Screen)))));
    useGaslessPreferenceStore.getState().resetGaslessPreference();
    try {
        await render();
        await act(() => harness.update.markWalletExecutionStarted('first'));
        rejected = true;
        await render();
        const quote = container.querySelector('[data-quote-details]');
        assert.equal(quote.hidden, false);
        assert.match(container.textContent, /Signing rejected/);

        await act(() => useGaslessPreferenceStore.getState().setGaslessEnabled(false));
        assert.equal(container.querySelector('[data-quote-details]'), quote, 'toggling preserves the quote node');
        assert.equal(quote.hidden, false, 'a rejected gasless attempt must not compact the standard quote');
        assert.equal(container.querySelector('[data-quote-layout]').dataset.quoteLayout, 'separate');
        assert.equal(harness.state.swapId, 'first', 'changing presentation does not discard the existing swap');
        assert.match(container.textContent, /Signing rejected/);

        await act(() => harness.update.markWalletExecutionStarted('first'));
        assert.equal(quote.hidden, false, 'restarting a single wallet prompt must not compact the quote');
        assert.equal(container.querySelector('[data-quote-layout]').dataset.quoteLayout, 'separate');

        await act(() => {
            useGaslessPreferenceStore.getState().setGaslessEnabled(true);
            harness.update.markWalletExecutionStarted('first');
        });
        assert.equal(harness.state.walletExecutionStarted, true, 'execution captures the current preference even before React rerenders');
        assert.equal(quote.hidden, false);
        await act(() => useGaslessPreferenceStore.getState().setGaslessEnabled(false));
        assert.equal(quote.hidden, false, 'another mode change cannot reuse the previous gasless attempt');
    } finally {
        await act(() => root.unmount());
        useGaslessPreferenceStore.getState().resetGaslessPreference();
    }
});

test('wallet execution layout belongs to the active swap and resets for a fresh attempt', async () => {
    const root = createRoot(container);
    const harness = createSwapHistoryHarness(async key => key.includes('/deposit_actions')
        ? { data: [] }
        : { data: { swap: {
            id: key.split('/')[2].split('?')[0], status: 'user_transfer_pending', requested_amount: 100,
            source_network: network, destination_network: network,
            source_token: token, destination_token: { asset: 'ETH', decimals: 18 },
            use_deposit_address: false, transactions: [],
        } } });
    const config = { provider: () => new Map(), revalidateOnFocus: false, revalidateOnReconnect: false };
    try {
        await act(async () => root.render(React.createElement(SWRConfig, { value: config },
            React.createElement(harness.Provider, null, React.createElement(harness.Completion)))));
        assert.equal(harness.state.walletExecutionStarted, false, 'a created swap is not executing yet');
        await act(() => harness.update.markWalletExecutionStarted('first'));
        assert.equal(harness.state.walletExecutionStarted, true);
        assert.equal(harness.state.resolved.showWithdrawScreen, true, 'approval does not imply a submitted deposit');
        await act(async () => harness.update.setSwapId('second'));
        assert.equal(harness.state.walletExecutionStarted, false, 'another swap must confirm its own quote');
        await act(() => harness.update.markWalletExecutionStarted('second'));
        assert.equal(harness.state.walletExecutionStarted, true);
        await act(() => harness.update.startFreshSwapAttempt());
        assert.equal(harness.state.walletExecutionStarted, false);
        await act(async () => harness.update.setSwapId('second'));
        assert.equal(harness.state.walletExecutionStarted, false, 'a fresh attempt clears the previous execution state');
    } finally {
        await act(() => root.unmount());
    }
});

for (const scenario of ['completed', 'sign-only', 'approval-only', 'existing-transaction', 'deposit-address']) {
    test(`restoring ${scenario} actions derives progress without inventing a wallet submission`, async () => {
        const root = createRoot(container);
        const requests = [];
        let actions = scenario === 'approval-only'
            ? [{ step: 'approve_permit2', status: 'completed' }, { step: 'sign', status: 'action_required' }, { step: 'publish', status: 'waiting' }]
            : [{ step: 'sign', status: 'completed' }];
        if (scenario !== 'sign-only' && scenario !== 'approval-only') actions.push({ step: 'publish', status: 'completed' });
        const details = { data: { swap: {
            id: 'first', status: 'user_transfer_pending', requested_amount: 100,
            source_network: network, destination_network: network,
            source_token: token, destination_token: { asset: 'ETH', decimals: 18 },
            use_deposit_address: scenario === 'deposit-address', transactions: [],
        } } };
        const harness = createSwapHistoryHarness(async key => {
            requests.push(key);
            if (key.includes('/deposit_actions')) return { data: actions };
            return details;
        });
        const transactions = harness.stores.useSwapTransactionStore;
        const signatures = harness.stores.useDepositSignatureStore;
        if (scenario !== 'approval-only') signatures.getState().setDepositSignature('first', Date.now() / 1000 + 60);
        transactions.getState().setStepTransaction('first', 'approve_permit2', '0xapproval', 'https://explorer.example.invalid/tx/0xapproval');
        if (scenario === 'existing-transaction') transactions.getState().setSwapTransaction('first', '0xalready-sent');
        const previousTransaction = transactions.getState().swapTransactions.first;
        const config = { provider: () => new Map(), revalidateOnFocus: false, revalidateOnReconnect: false };
        try {
            await act(async () => root.render(React.createElement(SWRConfig, { value: config },
                React.createElement(harness.Provider, null, React.createElement(harness.Completion)))));
            assert.deepEqual(harness.state.swapDetails.transactions, [], 'the independently polled swap still has no input');
            const submitted = scenario !== 'sign-only' && scenario !== 'approval-only' && scenario !== 'deposit-address';
            assert.equal(harness.state.resolved.showWithdrawScreen, !submitted);
            assert.equal(harness.state.resolved.phase, submitted ? 'input_pending' : 'awaiting_user_deposit');
            assert.equal(!!transactions.getState().swapTransactions.first?.hash, scenario === 'existing-transaction');
            assert.equal(!!signatures.getState().signatures.first, !submitted && scenario !== 'approval-only');
            assert.equal(transactions.getState().stepTransactions.first.approve_permit2.hash, '0xapproval');
            if (scenario === 'completed') {
                assert.equal(requests.filter(key => key.includes('exclude_deposit_actions')).length, 1,
                    'server action completion does not trigger a wallet-submission catchup');
                await act(async () => {
                    actions = actions.map(action => action.step === 'publish' ? { ...action, status: 'action_required' } : action);
                    await harness.update.mutateDepositActions();
                });
                assert.equal(harness.state.resolved.showWithdrawScreen, true, 'corrected actions reopen wallet controls');
                assert.equal(harness.state.resolved.phase, 'awaiting_user_deposit');
                assert.equal(transactions.getState().swapTransactions.first?.hash, undefined, 'completion never pins a fabricated submission');
                assert.equal(transactions.getState().stepTransactions.first.approve_permit2.hash, '0xapproval');
            }
            if (scenario === 'existing-transaction') {
                assert.deepEqual(transactions.getState().swapTransactions.first,
                    { ...previousTransaction, kind: 'frontend-swap' }, 'identify the flow while preserving the known receipt');
            }
        } finally {
            await act(() => root.unmount());
        }
    });
}

for (const cachedDetails of [false, true]) {
    test(`completed swaps load workflow history without initialSwapData (${cachedDetails ? 'cached' : 'uncached'} details)`, async t => {
        t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
        const root = createRoot(container);
        const detailsKey = id => `/swaps/${id}?exclude_deposit_actions=true`;
        const actionsKey = id => `/swaps/${id}/deposit_actions`;
        const detailsFor = id => ({ data: { swap: {
            id, status: 'completed', requested_amount: 100,
            source_network: network, destination_network: network,
            source_token: { ...token, asset: 'USDC' },
            destination_token: { asset: 'ETH', decimals: 18 },
            use_deposit_address: false,
            transactions: [
                { type: 'input', status: 'completed', transaction_hash: '0xinput', confirmations: 1, max_confirmations: 1 },
                { type: 'output', status: 'completed', transaction_hash: '0xoutput', amount: 0.05 },
            ],
        } } });
        const firstActions = ['approve_permit2', 'sign', 'publish'].map(step => ({ step, status: 'completed' }));
        const secondActions = [{ step: 'publish', status: 'completed' }];
        let finishSecondActions;
        const secondResponse = new Promise(resolve => { finishSecondActions = resolve; });
        const requests = [];
        const harness = createSwapHistoryHarness(async key => {
            requests.push(key);
            if (key === actionsKey('first')) return { data: firstActions };
            if (key === actionsKey('second')) return secondResponse;
            if (key === detailsKey('first')) return detailsFor('first');
            if (key === detailsKey('second')) return detailsFor('second');
            assert.fail(`Unexpected request: ${key}`);
        });
        const cache = new Map([[detailsKey('second'), { data: detailsFor('second') }]]);
        if (cachedDetails) cache.set(detailsKey('first'), { data: detailsFor('first') });
        let onFocus;
        let onReconnect;
        const config = {
            provider: () => cache, dedupingInterval: 0, focusThrottleInterval: 0,
            initFocus: callback => { onFocus = callback; return noop; },
            initReconnect: callback => { onReconnect = callback; return noop; },
        };
        const steps = () => [...container.querySelectorAll('li')].map(node => node.textContent);
        const actionRequests = () => requests.filter(key => key.includes('/deposit_actions'));
        try {
            await act(async () => root.render(React.createElement(SWRConfig, { value: config },
                React.createElement(harness.Provider, null, React.createElement(harness.Completion)))));
            assert.deepEqual(steps(), ['Approve token', 'Sign to swap', 'Confirm swap', 'Received 0.05 ETH']);
            assert.ok([...container.querySelectorAll('li')].every(node => node.dataset.status === 'complete'));
            assert.deepEqual(actionRequests(), [actionsKey('first')]);

            await act(async () => { t.mock.timers.tick(1000); onFocus(); onReconnect(); });
            assert.deepEqual(actionRequests(), [actionsKey('first')], 'completed history does not revalidate on focus/reconnect');

            await act(async () => harness.update.setSwapId('second'));
            assert.equal(harness.state.depositActionsResponse, undefined, 'pending history cannot leak from the previous swap');
            assert.deepEqual(steps(), ['Deposit confirmed', '0.05 ETH was sent to your address'], 'receipts remain visible while wallet history loads');
            await act(async () => { finishSecondActions({ data: secondActions }); await secondResponse; });
            assert.equal(harness.state.flow.kind, 'unresolved', 'a lone publication cannot distinguish a batch from a regular swap');
            assert.equal(harness.state.flow.evidence, 'ambiguous-publication');
            assert.deepEqual(steps(), ['Deposit confirmed', '0.05 ETH was sent to your address'], 'transaction receipts remain available without guessing the workflow');

            await act(async () => harness.update.setSwapId('first'));
            await act(async () => { t.mock.timers.tick(1000); });
            assert.deepEqual(steps(), ['Approve token', 'Sign to swap', 'Confirm swap', 'Received 0.05 ETH']);
            assert.deepEqual(actionRequests(), [actionsKey('first'), actionsKey('second')], 'reopening a swap reuses its cached history');
        } finally {
            finishSecondActions({ data: secondActions });
            await act(() => root.unmount());
            t.mock.timers.reset();
        }
    });
}

test('a real atomic swap keeps its receipts without completion time when the API returns only a sign action', async t => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'] });
    const root = createRoot(container);
    const route = { ...network, transaction_explorer_template: 'https://basescan.example.invalid/tx/{0}' };
    const response = { data: { swap: {
        id: 'first', status: 'completed', requested_amount: 3.177233,
        source_network: route, destination_network: route,
        source_token: { ...token, asset: 'USDC', decimals: 6, precision: 6 },
        destination_token: { asset: 'USDe', symbol: 'USDe', decimals: 18, precision: 6 },
        use_deposit_address: false,
        transactions: [
            { type: 'input', status: 'completed', transaction_hash: '0xatomic', confirmations: 1, max_confirmations: 1, timestamp: '2026-09-25T10:00:00Z' },
            { type: 'output', status: 'completed', transaction_hash: '0xatomic', amount: 3.169000329540956, timestamp: '2026-09-25T10:00:00Z' },
        ],
    } } };
    let finishActions;
    const actions = new Promise(resolve => { finishActions = resolve; });
    const harness = createSwapHistoryHarness(async key => {
        if (key === '/swaps/first?exclude_deposit_actions=true') return response;
        if (key === '/swaps/first/deposit_actions') return actions;
        assert.fail(`Unexpected request: ${key}`);
    });
    const cache = new Map();
    const config = { provider: () => cache, dedupingInterval: 0 };
    const assertReceipt = () => {
        assert.match(container.textContent, /Transfer complete/);
        assert.doesNotMatch(container.textContent, /Completed in/);
        const rows = [...container.querySelectorAll('li')];
        assert.deepEqual(rows.map(row => row.textContent), ['Deposit confirmed', '3.169 USDe was sent to your address']);
        assert.ok(rows.every(row => row.dataset.status === 'complete'));
        assert.deepEqual(rows.map(row => row.querySelector('a')?.href), [
            undefined,
            'https://basescan.example.invalid/tx/0xatomic',
        ]);
    };
    try {
        await act(async () => root.render(React.createElement(SWRConfig, { value: config },
            React.createElement(harness.Provider, null, React.createElement(harness.Completion)))));
        assertReceipt();
        await act(async () => {
            finishActions({ data: [{ type: 'sign', step: 'sign', status: 'completed' }] });
            await actions;
        });
        assert.equal(harness.state.depositActionsResponse.length, 1);
        assertReceipt();
        assert.doesNotMatch(container.textContent, /Sign to swap|Confirm swap/);
    } finally {
        finishActions({ data: [] });
        await act(() => root.unmount());
        t.mock.timers.reset();
    }
});

for (const provider of ['Hyperliquid', 'Polymarket']) {
    for (const outcome of ['failure', 'success']) {
        test(`${provider} retry after reload preserves its swap and controller through withdrawal ${outcome}`, async () => {
            const swap = {
                id: 'first', status: 'user_transfer_pending', requested_amount: 1,
                source_network: network, destination_network: network,
                source_token: { ...token, asset: 'USDC', decimals: 6 },
                destination_token: { ...token, asset: 'USDC', decimals: 6 },
                destination_address: '0xdestination', use_deposit_address: false, transactions: [],
            };
            const actions = [{ type: 'transfer', to_address: '0xdeposit', call_data: '0x', amount: 1, amount_in_base_units: '1000000' }];
            const harness = createSwapHistoryHarness(async key => key.includes('/deposit_actions')
                ? { data: actions }
                : { data: { swap } });
            const transfer = Promise.withResolvers();
            const records = [];
            const walletRequests = [];
            let successes = 0;
            let creates = 0;
            let mounts = 0;
            let current;
            const swapContext = {
                ...harness.context,
                useSwapDataUpdate: () => ({
            reportWalletActionFeedback: () => noop,
                    ...harness.context.useSwapDataUpdate(),
                    createSwap: async () => { creates++; throw new Error('A restored withdrawal must retain its swap'); },
                }),
            };
            const transactions = {
                swapTransactions: {},
                pendingSubmissions: {},
                markSubmissionPending: id => { transactions.pendingSubmissions[id] = true; },
                clearPendingSubmission: id => { delete transactions.pendingSubmissions[id]; },
                setSwapTransaction: (id, hash) => {
                    records.push([id, hash]);
                    transactions.swapTransactions[id] = { hash, timestamp: Date.now() };
                    delete transactions.pendingSubmissions[id];
                },
            };
            const rejection = { isUserRejection: error => error?.code === 4001 };
            const providerStores = {
                useSwapTransactionStore: Object.assign(selector => selector(transactions), { getState: () => transactions }),
            };
            const providerExecution = loadSource(`${withdraw}WithdrawalProviders/executeProviderWithdrawal.ts`, {
                '@layerswap/wallet-core/errors': rejection,
                '@/lib/apiClients/layerSwapApiClient': harness.api,
                '@/stores/swapTransactionStore': providerStores,
                '@/helpers/swapProgress': loadSource('helpers/swapProgress.ts', {
                    './gasless': gasless,
                    '@layerswap/widget-types': loadSource('../../types/src/SwapStatus.ts'),
                    '@/lib/apiClients/layerSwapApiClient': harness.api,
                }),
            });
            const providerId = provider.toLowerCase();
            const definition = loadSource(`../../../wallets/adapters/evm/src/additionalProviders/${providerId}/withdrawal.ts`)[`${providerId}Withdrawal`];
            const { useProviderWithdrawal } = loadSource(`${withdraw}WithdrawalProviders/useProviderWithdrawal.ts`, {
                '@/stores/swapTransactionStore': providerStores,
                ...walletHooks,
                '@/context/swap': swapContext,
                '@/context/withdrawalContext': { useWalletWithdrawalState: () => ({ onWalletWithdrawalSuccess: () => { successes++; } }) },
                '@/context/settings': { useInitialSettings: () => ({}), useSettingsState: () => ({ networks: [network], sourceRoutes: [] }) },
                '@/hooks/useTransfer': { useTransfer: () => ({ executeTransfer: async props => {
                    walletRequests.push(props);
                    if (walletRequests.length === 1) throw { code: 4001 };
                    return transfer.promise;
                } }) },
                '../Wallet/Common/executeWalletOperation': { executeWalletOperation: (_, execute) => execute() },
                '@layerswap/wallet-core/errors': rejection,
                '@layerswap/widget-types': { ActionMessageType: { TransactionRejected: 'TransactionRejected' } },
                './executeProviderWithdrawal': providerExecution,
                '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
                '@/helpers/swapFlow': { isSentByConnectedWallet: () => providerId !== 'polymarket' },
                '@/lib/ErrorHandler': { ErrorHandler: noop },
                '@/context/callbackProvider': { useCallbacks: () => ({ onSwapLifecycle: noop }) },
                '@/lib/swapLifecycle': { lifecycleContextFromSwap: () => ({}) },
                '@/components/utils/RoundDecimals': loadSource('components/utils/RoundDecimals.ts'),
            });
            function Withdrawal({ data }) {
                React.useEffect(() => { mounts++; }, []);
                current = useProviderWithdrawal({ swapBasicData: data.swapBasicData, swapId: data.swapId, refuel: false }, definition);
                return React.createElement('div', { 'data-withdrawal': true }, current.error?.details || (current.loading ? 'Preparing' : 'Ready'));
            }
            function Screen() {
                const data = harness.context.useSwapDataState();
                return data.swapBasicData ? React.createElement(Withdrawal, { data }) : 'Skeleton';
            }
            const root = createRoot(container);
            let pending;
            try {
                await act(async () => root.render(React.createElement(SWRConfig, { value: { provider: () => new Map() } },
                    React.createElement(harness.Provider, null, React.createElement(Screen)))));
                await act(async () => current.handleWithdraw());
                assert.equal(current.rejected, true);
                assert.equal(transactions.pendingSubmissions.first, undefined,
                    'a wallet rejection before submission permits a retry');
                await act(async () => { pending = current.handleWithdraw(); });
                assert.equal(creates, 0, 'a retry must reuse the restored swap');
                assert.ok(container.querySelector('[data-withdrawal]'));
                assert.equal(current.loading, true);
                assert.equal(mounts, 1);
                assert.deepEqual(walletRequests.map(request => request.swapId), ['first', 'first']);
                if (outcome === 'failure') {
                    await act(async () => { transfer.reject(new Error('Withdrawal unavailable')); await pending; });
                    assert.match(container.textContent, /Withdrawal unavailable/);
                    assert.equal(current.loading, false);
                    assert.deepEqual(records, []);
                    assert.equal(successes, 0);
                    assert.equal(transactions.pendingSubmissions.first, true,
                        'an ambiguous provider failure preserves its submission marker');
                } else {
                    await act(async () => { transfer.resolve('0xpublished'); await pending; });
                    assert.deepEqual(records, [['first', '0xpublished']]);
                    assert.equal(successes, 1);
                    assert.equal(transactions.pendingSubmissions.first, undefined);
                }
                assert.equal(creates, 0);
                assert.equal(mounts, 1, 'the retry must reuse the original controller');
            } finally {
                transfer.resolve('0xpublished');
                if (pending) await act(async () => pending);
                await act(async () => root.unmount());
            }
        });
    }
}

for (const gaslessEnabled of [true, false]) {
    test(`fresh retry after reload preserves the source account with gasless ${gaslessEnabled}`, async () => {
        const swap = {
            id: 'first', status: 'user_transfer_pending', requested_amount: 1,
            source_network: network, destination_network: network,
            source_token: token, destination_token: token,
            destination_address: '0xdestination', use_deposit_address: false, transactions: [],
        };
        const requests = [];
        const harness = createSwapHistoryHarness(async key => key.includes('/deposit_actions')
            ? { data: [] }
            : { data: { swap } }, {
            selectedAccount: account,
            onCreate: async params => {
                requests.push(params);
                return { data: { swap: { ...swap, id: 'replacement' } } };
            },
        });
        function Retry() {
            const { swapBasicData } = harness.context.useSwapDataState();
            const { startFreshSwapAttempt, createSwap } = harness.context.useSwapDataUpdate();
            if (!swapBasicData) return null;
            return React.createElement('button', { onClick: async () => {
                startFreshSwapAttempt();
                await createSwap({
                    from: swapBasicData.source_network, to: swapBasicData.destination_network,
                    fromAsset: swapBasicData.source_token, toAsset: swapBasicData.destination_token,
                    amount: swapBasicData.requested_amount,
                    destination_address: swapBasicData.destination_address, depositMethod: 'wallet',
                }, {});
            } }, 'Retry');
        }
        const root = createRoot(container);
        useGaslessPreferenceStore.getState().setGaslessEnabled(gaslessEnabled);
        try {
            await act(async () => root.render(React.createElement(SWRConfig, { value: { provider: () => new Map() } },
                React.createElement(harness.Provider, null, React.createElement(Retry)))));
            await act(async () => container.querySelector('button').click());
            assert.equal(requests.length, 1);
            assert.equal(requests[0].source_address, account.address);
            assert.equal(requests[0].refund_address, account.address);
            assert.equal(requests[0].use_gasless, gaslessEnabled);
            assert.equal(requests[0].use_frontend_swap, true);
        } finally {
            await act(() => root.unmount());
            useGaslessPreferenceStore.getState().resetGaslessPreference();
        }
    });
}

for (const failure of ['rejected', 'failed']) {
    test(`adjusting the amount after a ${failure} transfer replaces the swap and wallet payload`, async () => {
        const nativeToken = { symbol: 'ETH', asset: 'ETH', decimals: 18, precision: 6 };
        const formRoute = { ...network, token: nativeToken, tokens: [nativeToken] };
        const makeResponse = (id, amount) => ({ data: {
            swap: {
                id, status: 'user_transfer_pending', requested_amount: Number(amount),
                source_network: network, destination_network: network,
                source_token: nativeToken, destination_token: nativeToken,
                destination_address: '0xdestination', use_deposit_address: false, transactions: [], metadata: {},
            },
            quote: { receive_amount: Number(amount) },
            deposit_actions: [{ type: 'transfer', step: 'deposit', status: 'action_required', amount: Number(amount), to_address: '0xdeposit' }],
        } });
        const responses = new Map([['first', makeResponse('first', '1')]]);
        const requests = [];
        const walletRequests = [];
        const records = [];
        const harness = createSwapHistoryHarness(async key => {
            const id = key.split('/')[2].split('?')[0];
            const response = responses.get(id);
            assert.ok(response, `Unexpected swap request: ${key}`);
            return key.includes('/deposit_actions') ? { data: response.data.deposit_actions } : response;
        }, {
            selectedAccount: account,
            onCreate: async params => {
                requests.push(params);
                const response = makeResponse('replacement', params.amount);
                responses.set('replacement', response);
                return response;
            },
        });
        const store = value => Object.assign(selector => selector(value), { getState: () => value });
        const stores = {
            useSwapTransactionStore: store({ swapTransactions: {}, pendingSubmissions: {}, stepTransactions: {}, setSwapTransaction: (...args) => records.push(args) }),
            useGaslessAuthorizationStore: store({ authorizations: {} }),
            useDepositSignatureStore: store({ signatures: {}, removeDepositSignature: noop }),
        };
        const lifecycle = { lifecycleContextFromSwap: () => ({}), lifecycleErrorDetails: () => ({}) };
        const rejection = { isUserRejection: error => error?.code === 4001 };
        const execution = loadSource(`${withdraw}Wallet/Common/depositExecution.ts`, {
            '@/lib/address/explorerUrl': loadSource('lib/address/explorerUrl.ts'),
            '@/helpers/gasless': gasless,
            '@layerswap/widget-types': {
                ...transferTypes,
                ...loadSource('../../types/src/network.ts'),
                ActionMessageType: { TransactionExpired: 'TransactionExpired' },
            },
            '@/lib/apiClients/layerSwapApiClient': harness.api,
            '@/stores/swapTransactionStore': stores,
            '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore },
            './isUserRejection': rejection,
            '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
            '@/lib/swapLifecycle': lifecycle,
            '@/lib/widgetTelemetry': { widgetTelemetry: { beginOperation: () => noop } },
            './executeWalletOperation': loadSource(`${withdraw}Wallet/Common/executeWalletOperation.ts`, {
                '@/lib/swapLifecycle': lifecycle, './isUserRejection': rejection,
            }),
            '@/lib/ErrorHandler': { ErrorHandler: noop },
        });
        let walletView;
        let formAmount;
        const controllerImports = {
            ...walletHooks,
            '@/context/swap': harness.context,
            '@/context/settings': { useInitialSettings: () => ({}), useSettingsState: () => ({ networks: [formRoute], sourceRoutes: [formRoute], destinationRoutes: [formRoute] }) },
            '@/lib/swapLifecycle': lifecycle,
            '@/hooks/useTransferBlocked': { useTransferBlocked: noop },
            '@/lib/balances/useBalance': { useBalance: () => ({ balances: [{ network: network.name, token: 'ETH', amount: 1, isNativeCurrency: true }] }) },
            '@/lib/gases/useSWRGas': { default: () => ({ gasData: { gas: 0.01 } }) },
        };
        const { SendTransactionButton } = loadSource(`${withdraw}Wallet/Common/buttons.tsx`, {
            ...walletRequestImports,
            '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
            ...controllerImports,
            '@/context/callbackProvider': { useCallbacks: () => ({ onSwapLifecycle: noop }) },
            '@/hooks/useClientLayoutEffect': { useClientLayoutEffect: React.useLayoutEffect },
            '@/hooks/useDepositActionPolling': loadDepositActionPolling(harness.api, stores, harness.context),
            '@/helpers/swapProgress': loadSource('helpers/swapProgress.ts', {
                './gasless': gasless,
                '@layerswap/widget-types': loadSource('../../types/src/SwapStatus.ts'),
                '@/lib/apiClients/layerSwapApiClient': harness.api,
            }),
            '@/helpers/gasless': gasless,
            './isUserRejection': rejection,
            swr: { default: useSWR, useSWRConfig },
            '@/components/utils/numbers': { isDiffByPercent: () => false },
            '@/components/Wallet/WalletModal': { useConnectModal: () => ({}) },
            '@/context/depositSettings': { useDepositSettings: () => ({}) },
            '@/context/withdrawalContext': { useWalletWithdrawalState: () => ({}) },
            '@/lib/apiClients/layerSwapApiClient': harness.api,
            '@/lib/ErrorHandler': { ErrorHandler: noop },
            '@/lib/fees': { resolvePriceImpactValues: noop },
            '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore },
            '@/stores/swapTransactionStore': stores,
            '../../Presentation/WalletActionsView': { SendTransactionView: props => { walletView = props; return null; } },
            './depositExecution': execution,
        });
        const { default: Withdraw } = loadSource(`${withdraw}Withdraw.tsx`, {
            ...controllerImports,
            '@/stores/swapTransactionStore': stores,
            '@layerswap/widget-types': { NetworkType: { EVM: 'evm' } },
            '@/helpers/depositActions': loadSource('helpers/depositActions.ts'),
            '@/helpers/gasless': gasless,
            '@/hooks/useIsGaslessActive': { useIsGaslessActive: () => false },
            '@/hooks/useSelectedSourceWallet': { useSelectedSourceWallet: () => undefined },
            '@/helpers/walletCapabilities': { getWalletCapabilities: () => undefined },
            '@/components/utils/formatTokenAmount': { formatTokenAmount: value => String(value) },
            '@/components/utils/RoundDecimals': loadSource('components/utils/RoundDecimals.ts'),
            '@/components/Input/Amount/helpers': loadSource('components/Input/Amount/helpers.ts', {
                '@/components/utils/RoundDecimals': loadSource('components/utils/RoundDecimals.ts'),
                '@/lib/gases/resolveGasBalanceBudget': loadSource('lib/gases/resolveGasBalanceBudget.ts'),
            }),
            '@/components/Widget/Index': { Widget: { Footer: childrenOnly } },
            '@/helpers/swapFlow': loadSource('helpers/swapFlow.ts'),
            '@/hooks/useFee': { transformSwapDataToQuoteArgs: noop, useQuoteData: () => ({ minAllowedAmount: 0.001, maxAllowedAmount: 10 }) },
            '@/lib/gases/useOutOfGas': { default: () => ({ outOfGas: true }) },
            '@/lib/widgetTelemetry': { widgetTelemetry: { recordAmountInput: noop } },
            '../Form/SecondaryComponents/validationError/AdjustAmountButton': {
                AdjustAmountButton: ({ onEditAmount }) => React.createElement('button', { onClick: onEditAmount }, 'Adjust amount'),
            },
            '../Form/SecondaryComponents/validationError/RefreshBalanceButton': { RefreshBalanceButton: empty },
            './Presentation/BalanceWarningView': { GasWarningView: ({ adjustButton }) => adjustButton },
            './Presentation/WalletActionTransition': { WalletActionTransition: childrenOnly },
            '@/hooks/useLifecycleObservation': { useLifecycleObservation: noop },
            './WalletTransferButton': { default: ({ swapBasicData, warning }) => React.createElement(React.Fragment, null,
                warning, React.createElement(SendTransactionButton, { swapData: swapBasicData, refuel: false, onClick: async props => {
                    walletRequests.push(props);
                    if (walletRequests.length === 1) {
                        throw failure === 'rejected' ? { code: 4001 } : new Error('Insufficient gas');
                    }
                    return '0xpublished';
                } })) },
        });
        function Screen() {
            harness.state = harness.context.useSwapDataState();
            const formUpdate = harness.context.useSwapDataUpdate();
            return harness.state.swapBasicData ? React.createElement(Withdraw, { type: 'contained', onAdjustAmount: updates => { formAmount = updates.amount; formUpdate.setSubmitedFormValues(updates); } }) : null;
        }
        const root = createRoot(container);
        useGaslessPreferenceStore.getState().resetGaslessPreference();
        try {
            await act(async () => root.render(React.createElement(SWRConfig, { value: { provider: () => new Map() } },
                React.createElement(harness.Provider, null, React.createElement(Screen)))));
            await act(async () => walletView.handleClick());
            assert.equal(walletRequests.length, 1, harness.state.swapError);
            assert.equal(walletRequests[0].amount, 1);
            assert.equal(harness.state.swapId, 'first', 'wallet failure retains the original attempt until inputs change');
            await act(async () => container.querySelector('button').click());
            assert.equal(formAmount, '0.9898');
            assert.equal(harness.state.swapBasicData.requested_amount, '0.9898');
            assert.equal(harness.state.swapId, undefined, 'editing the amount returns to a draft until confirmation');
            assert.equal(requests.length, 0, 'editing the amount cannot create a replacement');
            await act(async () => walletView.handleClick());
            assert.equal(requests.length, 1);
            assert.equal(requests[0].amount, '0.9898');
            assert.equal(walletRequests.length, 2);
            assert.equal(walletRequests[1].amount, 0.9898);
            assert.equal(walletRequests[1].swapId, 'replacement');
            assert.deepEqual(records, [['replacement', '0xpublished', 'wallet-transfer']]);
        } finally {
            await act(() => root.unmount());
            useGaslessPreferenceStore.getState().resetGaslessPreference();
        }
    });
}

function createRetryHarness({
    transaction, authorization, fetchedAuthorization, inputTransactionStatus,
    transactions = [], depositActions = [], renderScreen = false,
}) {
    const harness = { freshAttempts: 0, fetchedAuthorization };
    const api = {
        default: class {
            GetGaslessAuthorizationAsync = async () => ({ data: harness.fetchedAuthorization });
        },
        BackendTransactionStatus: { Pending: 'pending', Completed: 'completed', Failed: 'failed' },
        TransactionStatus: { Pending: 'pending', Completed: 'completed', Failed: 'failed' },
        TransactionType: { Input: 'input', Output: 'output', Refuel: 'refuel', Refund: 'refund' },
    };
    const stores = loadSource('stores/swapTransactionStore.tsx', {
        zustand: coreRequire('zustand'),
        'zustand/middleware': coreRequire('zustand/middleware'),
        '@layerswap/utils/common': { browserOnlyMiddleware },
    });
    stores.useSwapTransactionStore.setState({ swapTransactions: transaction ? { S: transaction } : {}, pendingSubmissions: {} });
    stores.useGaslessAuthorizationStore.setState({ authorizations: authorization ? { S: authorization } : {} });
    stores.useDepositSignatureStore.setState({ signatures: {} });
    const swap = {
        id: 'S', status: 'user_transfer_pending', transactions,
        source_network: network, destination_network: network,
        source_token: token, destination_token: token,
        requested_amount: 1, destination_address: '0xdestination',
    };
    const context = { swapId: swap.id, swapBasicData: swap, swapDetails: swap, depositActionsResponse: depositActions };
    harness.stores = stores;
    const swapHooks = {
        useSwapDataState: () => context,
        useSwapDataUpdate: () => ({
            reportWalletActionFeedback: () => noop,
            startFreshSwapAttempt: () => { harness.freshAttempts++; },
            setSwapViewMounted: noop,
        }),
    };
    const statusHook = loadSource('hooks/useResolvedSwapStatus.ts', { '../context/swap': swapHooks });
    const { useGaslessAuthorizationStatus } = loadSource('hooks/useGaslessAuthorizationStatus.ts', {
        swr: { default: useSWR },
        '@/lib/apiClients/layerSwapApiClient': api,
        '@/stores/swapTransactionStore': stores,
        '@/helpers/gasless': gasless,
    });
    const { useGaslessAuthorization } = loadSource('hooks/useGaslessAuthorization.ts', {
        '@layerswap/widget-types': loadSource('../../types/src/SwapStatus.ts'),
        '@/lib/apiClients/layerSwapApiClient': api,
        '@/stores/swapTransactionStore': stores,
        '@/helpers/gasless': gasless,
        '@/helpers/gaslessFailureMessage': loadSource('helpers/gaslessFailureMessage.ts'),
    });
    const { resolveSwapPhase } = loadSource('components/utils/resolveSwapPhase.ts', {
        '@layerswap/widget-types': loadSource('../../types/src/SwapStatus.ts'),
        '../../lib/apiClients/layerSwapApiClient': api,
        '../../Models/RangeError': loadSource('Models/RangeError.ts'),
        '../Pages/Swap/Withdraw/Processing/types': loadSource(`${withdraw}Processing/types.ts`),
        './formatTime': loadSource('components/utils/formatTime.ts'),
        './swapPhase': loadSource('components/utils/swapPhase.ts'),
    });
    const { useSwapRetry } = loadSource('hooks/useSwapRetry.ts', {
        '@/context/swap': swapHooks,
        '@/stores/swapTransactionStore': stores,
        '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore },
        '@/helpers/swapProgress': loadSource('helpers/swapProgress.ts', {
            './gasless': gasless,
            '@layerswap/widget-types': loadSource('../../types/src/SwapStatus.ts'),
            '@/lib/apiClients/layerSwapApiClient': api,
        }),
        './useGaslessAuthorization': loadSource('helpers/gaslessFailureMessage.ts'),
        './useResolvedSwapStatus': statusHook,
    });
    const { default: Processing } = loadSource(`${withdraw}Processing/Processing.tsx`, {
        '@/components/Common/CountDownTimer': { default: empty },
        '@/context/callbackProvider': { useCallbacks: () => ({ onSwapLifecycle: noop }) },
        '@/context/depositSettings': { useDepositSettings: () => ({}) },
        '@/hooks/useResolvedSwapStatus': statusHook,
        '@/lib/address/explorerUrl': { getExplorerUrl: noop },
        '@/lib/apiClients/layerSwapApiClient': api,
        '@/lib/ErrorHandler': { ErrorHandler: noop },
        '@/stores/swapTransactionStore': stores,
        'react-use-intercom': { useIntercom: () => ({ boot: noop, show: noop, update: noop }) },
        '../Failed': { default: empty },
        '../Presentation/ProcessingView': { ProcessingView: empty },
        '../Wallet/Common/actionMessage': { ActionMessage: empty, useActionMessage: empty },
        '@/stores/gaslessPreferenceStore': { useGaslessPreferenceStore },
        '@/context/swap': swapHooks,
        '@/lib/swapLifecycle': { lifecycleContextFromSwap: () => ({}), PHASE_LIFECYCLE_EVENTS: {} },
        '@/hooks/useLifecycleObservation': { useLifecycleObservation: noop },
        '@/hooks/useClientLayoutEffect': { useClientLayoutEffect: React.useLayoutEffect },
    });
    const SwapDetails = renderScreen ? loadSource(`${withdraw}SwapDetails.tsx`, {
        ...walletHooks,
        '@/context/swap': swapHooks,
        '@/context/callbackProvider': { useCallbacks: () => ({ onBackClick: noop, onSwapLifecycle: noop }) },
        '@/lib/swapLifecycle': { lifecycleContextFromSwap: () => ({}) },
        '@/hooks/useGaslessAuthorizationStatus': { useGaslessAuthorizationStatus: noop },
        '@/hooks/useResolvedSwapStatus': statusHook,
        '@/hooks/useSwapRetry': { useSwapRetry },
        '@/components/Common/Sceletons': { SwapDetailsSceleton: empty },
        '@/components/Widget/Index': { Widget: Object.assign(childrenOnly, { Footer: childrenOnly }) },
        './Presentation/Page2Sections': sections,
        './Presentation/Page2Contained': { Page2Contained: childrenOnly },
        './Presentation/RetryView': loadSource(`${withdraw}Presentation/RetryView.tsx`, {
            '@/components/Buttons/submitButton': {
                default: ({ children, onClick, isDisabled }) => React.createElement('button', { onClick, disabled: isDisabled }, children),
            },
        }),
        './Summary': { default: empty },
        './SwapQuoteDetails': { SwapQuoteDetails: empty },
        './ManualWithdraw': { default: empty },
        './Processing': { default: props => React.createElement(Processing, { ...props, swapBasicData: swap, swapDetails: swap }) },
        './Withdraw': { default: () => React.createElement('div', { 'data-withdrawal': true }, 'Wallet controls') },
    }).default : undefined;
    function ProbeBody() {
        const { mutate } = useSWRConfig();
        const fetched = useGaslessAuthorizationStatus(swap.id, depositActions);
        const { failureStatus } = useGaslessAuthorization(swap, depositActions, fetched);
        context.gaslessAuthorization = fetched;
        context.inputTransactionStatus = inputTransactionStatus;
        context.resolved = resolveSwapPhase({
            swapDetails: swap,
            inputTxStatusFromApi: inputTransactionStatus?.status,
            gaslessFailureStatus: failureStatus,
            depositCompleted: gasless.isGaslessAuthorizationSubmitted(fetched),
        });
        harness.refreshAuthorization = async result => {
            harness.fetchedAuthorization = result;
            await mutate(gasless.gaslessAuthorizationKey(swap.id));
        };
        harness.resolved = context.resolved;
        harness.retry = useSwapRetry();
        if (SwapDetails) return React.createElement(SwapDetails, { type: 'contained' });
        return React.createElement(Processing, { swapBasicData: swap, swapDetails: swap });
    }
    const config = { provider: () => new Map(), revalidateOnFocus: false, revalidateOnReconnect: false };
    harness.Probe = () => React.createElement(SWRConfig, { value: config }, React.createElement(ProbeBody));
    return harness;
}

test('a past signing deadline cannot fail a swap while the fetched authorization remains accepted', async () => {
    const harness = createRetryHarness({
        authorization: { kind: 'gasless', validBefore: 0 },
        fetchedAuthorization: { status: 'initiated' },
        depositActions: [{ type: 'sign', step: 'sign', status: 'completed' }],
    });
    const root = createRoot(container);
    try {
        await act(async () => root.render(React.createElement(harness.Probe)));
        assert.equal(harness.resolved.phase, 'awaiting_user_deposit');
        assert.equal(harness.resolved.failureReason, undefined);
        assert.equal(harness.retry.canRetry, false);
        assert.deepEqual(harness.stores.useGaslessAuthorizationStore.getState().authorizations.S,
            { kind: 'gasless', validBefore: 0 }, 'the signing deadline stays receipt metadata');
    } finally {
        await act(() => root.unmount());
    }
});

for (const status of ['expired', 'insufficient', 'rejected']) {
    for (const label of ['Try again', 'Switch to standard transfer']) {
        test(`pre-broadcast ${status} authorization exposes a working ${label} control`, async () => {
            const harness = createRetryHarness({
                authorization: { kind: 'gasless', validBefore: 1000 },
                depositActions: [{ type: 'sign', step: 'sign', status: 'completed' }],
                renderScreen: true,
            });
            const root = createRoot(container);
            useGaslessPreferenceStore.getState().resetGaslessPreference();
            try {
                await act(async () => root.render(React.createElement(harness.Probe)));
                assert.ok(container.querySelector('[data-withdrawal]'), 'accepted signing waits for publication');
                assert.equal(container.querySelector('button'), null);

                await act(async () => harness.refreshAuthorization({ status }));
                assert.equal(harness.resolved.phase, 'failed');
                assert.equal(container.querySelector('[data-withdrawal]'), null);
                const button = [...container.querySelectorAll('button')].find(item => item.textContent === label);
                assert.ok(button, 'terminal pre-broadcast failure must expose recovery');
                await act(async () => button.click());

                assert.equal(harness.freshAttempts, 1);
                assert.deepEqual(harness.stores.useGaslessAuthorizationStore.getState().authorizations.S,
                    { kind: 'gasless', validBefore: 1000 }, 'retry retains signing receipts as history');
                assert.equal(harness.stores.useSwapTransactionStore.getState().swapTransactions.S, undefined);
                assert.equal(useGaslessPreferenceStore.getState().gaslessEnabled, label === 'Try again');
            } finally {
                await act(() => root.unmount());
                useGaslessPreferenceStore.getState().resetGaslessPreference();
            }
        });
    }
}

for (const action of ['retry', 'switchToStandard']) {
    for (const scenario of [
        { name: 'a pending broadcast hash', transaction: { hash: '0xbroadcast', timestamp: 1 }, inputTransactionStatus: { hash: '0xbroadcast', status: 'pending' } },
        { name: 'a broadcast hash awaiting source-chain acknowledgment', transaction: { hash: '0xbroadcast', timestamp: 1 } },
        { name: 'a broadcast hash in the authorization response', authTransaction: { transaction_hash: '0xbroadcast', status: 'pending' } },
        { name: 'an input already detected by the backend', transaction: { hash: '0xbroadcast', timestamp: 1 }, transactions: [{ type: 'input', transaction_hash: '0xbroadcast', status: 'pending', confirmations: 0, max_confirmations: 1 }] },
    ]) {
        test(`${action} preserves ${scenario.name} when authorization expires`, async () => {
            const authorization = { kind: 'gasless', validBefore: 0 };
            const harness = createRetryHarness({ ...scenario, authorization,
                fetchedAuthorization: { status: 'expired', transaction: scenario.authTransaction } });
            const root = createRoot(container);
            useGaslessPreferenceStore.getState().resetGaslessPreference();
            useGaslessPreferenceStore.getState().reportGaslessUnavailable('deposit', 'Expired');
            try {
                await act(async () => root.render(React.createElement(harness.Probe)));
                assert.equal(harness.retry.canRetry, false);
                assert.equal(harness.retry.canSwitchToStandard, false);
                const receiptBeforeRetry = harness.stores.useGaslessAuthorizationStore.getState().authorizations.S;
                await act(async () => harness.retry[action]());
                assert.deepEqual(harness.stores.useSwapTransactionStore.getState().swapTransactions.S, scenario.transaction);
                assert.equal(harness.stores.useGaslessAuthorizationStore.getState().authorizations.S, receiptBeforeRetry,
                    'blocked retry leaves the reconciled signing receipt unchanged');
                assert.equal(harness.freshAttempts, 0);
                assert.equal(harness.resolved.showWithdrawScreen, false);
                assert.equal(useGaslessPreferenceStore.getState().gaslessEnabled, true);
                assert.equal(useGaslessPreferenceStore.getState().gaslessUnavailable, true);
            } finally {
                await act(() => root.unmount());
            }
        });
    }

    test(`${action} safely restarts an authorization the API reports expired before broadcast`, async () => {
        const harness = createRetryHarness({ authorization: { kind: 'gasless', validBefore: 0 }, fetchedAuthorization: { status: 'expired' } });
        const root = createRoot(container);
        useGaslessPreferenceStore.getState().resetGaslessPreference();
        try {
            await act(async () => root.render(React.createElement(harness.Probe)));
            assert.equal(harness.retry.canRetry, true);
            assert.equal(harness.retry.canSwitchToStandard, true);
            await act(async () => harness.retry[action]());
            assert.equal(harness.stores.useSwapTransactionStore.getState().swapTransactions.S, undefined);
            assert.deepEqual(harness.stores.useGaslessAuthorizationStore.getState().authorizations.S,
                { kind: 'gasless', validBefore: 0 }, 'fresh attempts retain the original signing receipt');
            assert.equal(harness.freshAttempts, 1);
            assert.equal(useGaslessPreferenceStore.getState().gaslessEnabled, action === 'retry');
        } finally {
            await act(() => root.unmount());
        }
    });

    test(`${action} rechecks submission evidence recorded after its render`, async () => {
        const harness = createRetryHarness({ authorization: { kind: 'gasless', validBefore: 0 }, fetchedAuthorization: { status: 'expired' } });
        const root = createRoot(container);
        useGaslessPreferenceStore.getState().resetGaslessPreference();
        try {
            await act(async () => root.render(React.createElement(harness.Probe)));
            const previousCallback = harness.retry[action];
            await act(async () => {
                harness.stores.useSwapTransactionStore.getState().setSwapTransaction('S', '0xbroadcast');
                previousCallback();
            });
            assert.equal(harness.stores.useSwapTransactionStore.getState().swapTransactions.S?.hash, '0xbroadcast');
            assert.ok(harness.stores.useGaslessAuthorizationStore.getState().authorizations.S);
            assert.equal(harness.freshAttempts, 0);
            assert.equal(useGaslessPreferenceStore.getState().gaslessEnabled, true);
        } finally {
            await act(() => root.unmount());
        }
    });

    test(`${action} does not apply an old expiry to a renewed authorization`, async () => {
        const harness = createRetryHarness({ authorization: { kind: 'gasless', validBefore: 0 }, fetchedAuthorization: { status: 'expired' } });
        const root = createRoot(container);
        useGaslessPreferenceStore.getState().resetGaslessPreference();
        try {
            await act(async () => root.render(React.createElement(harness.Probe)));
            const previousCallback = harness.retry[action];
            await act(async () => {
                harness.stores.useGaslessAuthorizationStore.getState().setGaslessAuthorization('S', 1000);
                previousCallback();
            });
            assert.equal(harness.stores.useSwapTransactionStore.getState().swapTransactions.S, undefined);
            assert.equal(harness.stores.useGaslessAuthorizationStore.getState().authorizations.S?.validBefore, 1000);
            assert.equal(harness.freshAttempts, 0);
            assert.equal(useGaslessPreferenceStore.getState().gaslessEnabled, true);
        } finally {
            await act(() => root.unmount());
        }
    });
}

test('retry still restarts a failed ordinary transaction without a live authorization', async () => {
    const harness = createRetryHarness({ transaction: { hash: '0xfailed', timestamp: 1 }, inputTransactionStatus: { hash: '0xfailed', status: 'failed' } });
    const root = createRoot(container);
    try {
        await act(async () => root.render(React.createElement(harness.Probe)));
        assert.equal(harness.retry.canRetry, true);
        assert.equal(harness.retry.canSwitchToStandard, false);
        await act(async () => harness.retry.retry());
        assert.deepEqual(harness.stores.useSwapTransactionStore.getState().swapTransactions.S,
            { hash: '0xfailed', timestamp: 1 }, 'failed transaction receipts remain available as history');
        assert.equal(harness.freshAttempts, 1);
    } finally {
        await act(() => root.unmount());
        useGaslessPreferenceStore.getState().resetGaslessPreference();
    }
});

test.after(() => dom.window.close());
