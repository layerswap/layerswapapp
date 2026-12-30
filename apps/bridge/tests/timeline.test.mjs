import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { JSDOM } from 'jsdom';
import React, { act } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';

const directory = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const widgetRequire = createRequire(new URL('../../../packages/widget/core/package.json', import.meta.url));
const temporary = mkdtempSync(join(directory, '.timeline-'));
process.on('exit', () => rmSync(temporary, { recursive: true, force: true }));
const dom = new JSDOM(
    '<!doctype html><html><body><div id="root"></div></body></html>',
    { url: 'https://timeline.example.invalid' },
);
for (const name of [
    'window',
    'document',
    'HTMLElement',
    'Element',
    'SVGElement',
    'Node',
    'DocumentFragment',
    'MutationObserver',
    'CustomEvent',
    'getComputedStyle',
    'customElements',
]) {
    globalThis[name] = dom.window[name];
}
Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: dom.window.navigator,
});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};
dom.window.matchMedia = () => ({
    matches: true,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
});
// JSDOM does not paint canvases or load QR logo images. Keep the real QR renderer
// mounted; visual QR output is checked in the browser.
dom.window.HTMLCanvasElement.prototype.getContext = () => Object.fromEntries(
    ['setTransform', 'fillRect', 'beginPath', 'moveTo', 'lineTo', 'quadraticCurveTo', 'closePath', 'stroke', 'fill', 'arc', 'save', 'ellipse', 'roundRect', 'drawImage', 'restore'].map(name => [name, () => {}]),
);
globalThis.Image = class {
    width = 40;
    height = 40;
    set src(value) {
        assert.match(value, /^data:image\//, 'preview QR logos must be local synthetic data');
        queueMicrotask(() => this.onload?.());
    }
};
dom.window.scrollTo = () => {};
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
};
const forbidden = [];
const reject = (name) => () => {
    forbidden.push(name);
    throw new Error(`Preview called ${name}`);
};
globalThis.fetch = reject('fetch');
dom.window.fetch = globalThis.fetch;
dom.window.XMLHttpRequest.prototype.open = reject('XHR');
dom.window.ethereum = { request: reject('wallet request') };
dom.window.Intercom = reject('support');
for (const method of ['setItem', 'removeItem', 'clear'])
    dom.window.Storage.prototype[method] = reject(`storage.${method}`);
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
const originalInterval = globalThis.setInterval;
globalThis.setInterval = reject('setInterval');
// Detect native input events against JSDOM so slider changes exercise React's handlers.
const { createRoot, hydrateRoot } = await import('react-dom/client');

// Bundle the actual package export, using the same workspace package boundaries as Next.
await build({
    stdin: {
        contents: `export { Page2Preview, resolveSwapPhase, resolveSwapFlow, SwapPhase } from '@layerswap/widget/internal';
        export { TimelinePreview } from './features/timeline/TimelinePreview';
        export { scenarios, scenarioGroups, scenarioWidgets, EPOCH } from './features/timeline/fixtures';
        export { selectTime, selectScenario } from './features/timeline/model';
        export { MethodCard } from '../../packages/widget/core/dist/esm/components/Pages/Deposit/Options/MethodPickerView.js';
        export { PanelHeaderView } from '../../packages/ui-kit/dist/esm/panel/PanelHeaderView.js';
        export { DepositAddressFormButtonView } from '../../packages/widget/core/dist/esm/components/Pages/Swap/Form/DepositAddressForm/DepositAddressFormButtonView.js';
        export { default as TimelinePage } from './pages/timeline.dev.mjs';
        export { default as App } from './pages/_app';
        export { SendTransactionView, ConnectWalletView } from '../../packages/widget/core/dist/esm/components/Pages/Swap/Withdraw/Presentation/WalletActionsView.js';
        export { ProcessingView } from '../../packages/widget/core/dist/esm/components/Pages/Swap/Withdraw/Presentation/ProcessingView.js';
        export { isDepositWorkflowComplete } from '../../packages/widget/core/dist/esm/helpers/depositActions.js';
        export { gaslessFailureMessage } from '../../packages/widget/core/dist/esm/helpers/gaslessFailureMessage.js';
        export { isGaslessAuthorizationSubmitted } from '../../packages/widget/core/dist/esm/helpers/gasless.js';
        export { SpecializedWithdrawalView } from '../../packages/widget/core/dist/esm/components/Pages/Swap/Withdraw/Presentation/SpecializedWithdrawalView.js';
        export { default as ProductionSummary } from '../../packages/widget/core/dist/esm/components/Pages/Swap/Withdraw/Summary/Summary.js';
        export { SlippageView } from '../../packages/widget/core/dist/esm/components/Pages/Swap/Form/FeeDetails/SlippageView.js';
        export { Slippage as ProductionSlippage } from '../../packages/widget/core/dist/esm/components/Pages/Swap/Form/FeeDetails/Slippage.js';
        export { GasFeeView } from '../../packages/widget/core/dist/esm/components/Pages/Swap/Form/FeeDetails/SwapQuote/GasFeeView.js';
        export { ManualDepositButtonView } from '../../packages/widget/core/dist/esm/components/Pages/Swap/Withdraw/Presentation/ManualDepositButtonView.js';
        export { ConfirmationContent } from '../../packages/widget/core/dist/esm/components/Modal/ConfirmationContent.js';
        export { CopyButtonView } from '@layerswap/ui-kit/internal';
        export { SettingsStateContext } from '../../packages/widget/core/dist/esm/context/settings.js';`,
        resolveDir: resolve(directory, '..'),
        loader: 'tsx',
    },
    outfile: join(temporary, 'preview.mjs'),
    platform: 'node',
    format: 'esm',
    bundle: true,
    loader: { '.js': 'jsx' },
    external: [
        'react',
        'react-dom',
        'react-dom/*',
        'next/head',
        'next/web-vitals',
    ],
    banner: {
        js: "import { createRequire as _createRequire } from 'node:module'; const require = _createRequire(import.meta.url);",
    },
    mainFields: ['module', 'main'],
    jsx: 'automatic',
    metafile: true,
    logLevel: 'silent',
    plugins: [
        {
            name: 'workspace-packages',
            setup(builder) {
                builder.onResolve({ filter: /^framer-motion$/ }, () => ({
                    path: widgetRequire.resolve('framer-motion'),
                    external: true,
                }));
                builder.onResolve({ filter: /^next\/(head|router)$/ }, (args) => ({
                    path: require.resolve(args.path),
                    external: true,
                }));
                builder.onResolve({ filter: /^@layerswap\// }, (args) => ({
                    path: require.resolve(args.path, {
                        paths: [args.resolveDir],
                    }),
                }));
                builder.onLoad({ filter: /\.module\.css$/ }, () => ({
                    contents:
                        'export default new Proxy({}, { get: (_, key) => key });',
                    loader: 'js',
                }));
                builder.onLoad({ filter: /\.css$/ }, () => ({
                    contents: '',
                    loader: 'js',
                }));
            },
        },
    ],
});
const {
    TimelinePreview,
    MethodCard,
    PanelHeaderView,
    DepositAddressFormButtonView,
    resolveSwapPhase,
    resolveSwapFlow,
    isDepositWorkflowComplete,
    SwapPhase,
    scenarios,
    scenarioGroups,
    scenarioWidgets,
    EPOCH,
    selectTime,
    selectScenario,
    TimelinePage,
    App,
    SendTransactionView,
    ProcessingView,
    gaslessFailureMessage,
    isGaslessAuthorizationSubmitted,
    ConnectWalletView,
    SpecializedWithdrawalView,
    ProductionSummary,
    SlippageView,
    ProductionSlippage,
    GasFeeView,
    ManualDepositButtonView,
    ConfirmationContent,
    CopyButtonView,
    SettingsStateContext,
} = await import(pathToFileURL(join(temporary, 'preview.mjs')).href);


const preview = (snapshot, seconds, mode = 'component') =>
    React.createElement(TimelinePreview, {
        snapshot,
        mode,
        now: EPOCH + seconds * 1000,
    });
const phase = (s) =>
    resolveSwapPhase({
        swapDetails: s.details,
        refuel: s.refuel,
        inputTxStatusFromApi: s.inputTxStatusFromApi,
        depositCompleted: isGaslessAuthorizationSubmitted(s.gaslessAuthorization)
            || (!s.swap.use_deposit_address && isDepositWorkflowComplete(s.depositActions ?? [])),
        walletActionExecuting: s.wallet.kind === 'send' && !!s.wallet.pending,
        gaslessFailureStatus: [
            'expired',
            'insufficient',
            'rejected',
        ].includes(s.gaslessAuthorization?.status) ? s.gaslessAuthorization.status : undefined,
        isDepositFlow: s.isDepositFlow,
    });

const snapshotFlow = s => resolveSwapFlow({
    isDraft: !s.swapId,
    atomicBatchAvailable: s.atomicBatchAvailable,
    gaslessEnabled: s.quoteState.gasless,
    transaction: s.storedWalletTransaction,
    swapData: s.swap, depositActions: s.depositActions, quote: s.quote,
    stepTransactions: s.stepTransactions, gaslessAuthorization: s.gaslessAuthorization,
    sourceProvider: s.sourceProvider ?? (s.wallet.kind === 'specialized' ? s.wallet.provider : undefined),
    walletExecutionStarted: s.walletExecutionStarted, isDepositFlow: s.isDepositFlow,
    hasRefuel: !!s.refuel, resolved: phase(s),
    transactionHash: s.details.transactions.find(t => t.type === 'input')?.transaction_hash || s.gaslessAuthorization?.transaction?.transaction_hash || s.storedWalletTransaction?.hash,
    outputTransactionHash: s.details.transactions.find(t => t.type === 'output')?.transaction_hash,
});


const surface = node => node?.closest('[data-wallet-execution-panel="workflow"]') ?? node;

test('all mounted previews ignore clicks and keyboard activation without requests, persistence or reports', async () => {
    const container = document.getElementById('root');
    const root = createRoot(container);
    const errors = [];
    const originalError = console.error;
    console.error = (...args) => errors.push(args.join(' '));
    try {
        for (const mode of ['component', 'modal'])
            for (const scenario of scenarios) {
                for (const m of scenario.milestones) {
                    await act(async () =>
                        root.render(preview(m.snapshot, m.at, mode)),
                    );
                    const before = container.textContent;
                    await act(async () => {
                        for (const action of container.querySelectorAll(
                            'button, a, [role="button"], [class*="cursor-pointer"]',
                        )) {
                            action.dispatchEvent(
                                new window.MouseEvent('click', {
                                    bubbles: true,
                                    cancelable: true,
                                }),
                            );
                            action.dispatchEvent(
                                new window.MouseEvent('auxclick', {
                                    bubbles: true,
                                    cancelable: true,
                                    button: 1,
                                }),
                            );
                            action.dispatchEvent(
                                new window.KeyboardEvent('keydown', {
                                    key: 'Enter',
                                    bubbles: true,
                                    cancelable: true,
                                }),
                            );
                        }
                    });
                    assert.equal(
                        container.textContent,
                        before,
                        `${scenario.id}/${m.id}`,
                    );
                }
            }
        assert.deepEqual(forbidden, []);
        assert.deepEqual(errors, []);
    } finally {
        await act(async () => root.unmount());
        console.error = originalError;
    }
});

const chooseOption = async (container, selector, label) => {
    const picker = container.querySelector(selector);
    await act(async () => picker.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
    const option = [...document.querySelectorAll('[role="option"]')].find(item => item.textContent === label);
    assert.ok(option, label);
    await act(async () => option.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
};
const chooseGroup = (container, group) => chooseOption(container, '#timeline-group', group);
const chooseMode = async (container, mode) => {
    const tab = [...container.querySelectorAll('[role="tab"]')].find(item => item.textContent.toLowerCase() === mode);
    assert.ok(tab, mode);
    await act(async () => tab.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
};
const chooseLayout = async (container, label) => {
    const button = [...container.querySelectorAll('[aria-label="Preview layout"] button')].find(button => button.textContent === label);
    assert.ok(button, label);
    await act(async () => button.click());
    assert.equal(button.getAttribute('aria-pressed'), 'true');
};


test('deposit address summary keeps the route and uses actual transferred amounts at completion', async () => {
    const container = document.getElementById('root');
    const root = createRoot(container);
    const scenario = scenarios.find(s => s.id === 'deposit-widget-address');
    const confirming = scenario.milestones.find(m => m.label === 'Confirming deposit');
    const completed = scenario.milestones.at(-1);
    const snapshot = {
        ...completed.snapshot,
        transfer: {
            ...completed.snapshot.transfer,
            details: {
                ...completed.snapshot.transfer.details,
                transactions: completed.snapshot.transfer.details.transactions.map(tx => ({
                    ...tx,
                    amount: tx.type === 'input' ? 107.25 : tx.type === 'output' ? 106.123456 : tx.amount,
                })),
            },
        },
    };
    try {
        for (const mode of ['component', 'modal']) {
            await act(async () => root.render(preview(confirming.snapshot, confirming.at, mode)));
            const summary = container.querySelector('[data-wallet-execution-panel="overview"]');
            assert.match(summary.textContent, /100 USDC.*Ethereum.*99 USDC.*Base/);
            await act(async () => root.render(preview(snapshot, completed.at, mode)));
            assert.equal(container.querySelector('[data-wallet-execution-panel="overview"]'), summary, 'progress updates retain the summary');
            assert.match(summary.textContent, /107.25 USDC.*Ethereum.*106.12 USDC.*Base/);
            assert.doesNotMatch(summary.textContent, /106.123456|99 USDC/);
        }
        assert.deepEqual(forbidden, []);
    } finally {
        await act(async () => root.unmount());
    }
});


test('quote disclosures work in both modes and reset on timeline navigation without enabling swap actions', async () => {
    const container = document.getElementById('root');
    const root = createRoot(container);
    const previewElement = () => container.querySelector('[data-page2-preview]');
    const expanded = () =>
        previewElement().querySelector('[data-value="quote"] [data-page2-quote-disclosure][aria-expanded]')
            ?.getAttribute('aria-expanded') === 'true';
    const click = async (label, scope = container) => {
        const button = [...scope.querySelectorAll('button')].find(
            (b) => b.getAttribute('aria-label') === label || b.textContent === label,
        );
        assert.ok(button, label);
        await act(async () => (button.querySelector('span') ?? button).click());
    };
    const toggleDepositDetails = () => act(async () => previewElement().querySelector('[data-page2-quote-disclosure]').click());
    const choose = async (label) => {
        const groupId = scenarios.find(s => s.label === label).group;
        const group = scenarioGroups.find(group => group.id === groupId).label;
        if (container.querySelector('#timeline-group').textContent !== group) await chooseGroup(container, group);
        const button = [...container.querySelectorAll('aside button[aria-pressed]')].find(
            (b) => b.getAttribute('aria-label') === label,
        );
        assert.ok(button, label);
        await act(async () => button.click());
    };
    const scrub = async seconds => {
        const slider = container.querySelector('#timeline-time');
        await act(async () => {
            Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(slider, String(seconds));
            slider.dispatchEvent(new window.Event('input', { bubbles: true }));
        });
        assert.equal(container.querySelector('output[for="timeline-time"]').textContent, `00:00:${String(seconds).padStart(2, '0')}`);
    };
    const selectMilestone = async seconds => {
        const button = [...container.querySelectorAll('[aria-label="Milestones"] button')].find(
            item => item.textContent.startsWith(`00:00:${String(seconds).padStart(2, '0')}`),
        );
        assert.ok(button, `milestone at ${seconds} seconds`);
        await act(async () => button.click());
        assert.equal(container.querySelector('#timeline-time').value, String(seconds));
    };
    try {
        await act(async () => root.render(React.createElement(TimelinePage)));
        await chooseLayout(container, 'Timeline');
        for (const mode of ['component', 'modal']) {
            await chooseMode(container, mode);
            await choose('Successful wallet transfer');
            await click('See details', previewElement());
            assert.equal(expanded(), true);
            assert.equal(container.querySelector('input[type="range"]').value, '0');
            await click('Close details', previewElement());
            assert.equal(expanded(), false);
            await click('See details', previewElement());

            // Opening details does not permit transaction, navigation or support actions.
            const before = previewElement().textContent;
            await act(async () => {
                for (const button of previewElement().querySelectorAll('button:not([data-page2-quote-disclosure])')) {
                    const event = new window.MouseEvent('click', { bubbles: true, cancelable: true });
                    button.dispatchEvent(event);
                    assert.equal(event.defaultPrevented, true);
                }
            });
            assert.equal(previewElement().textContent, before);
            await click('Next →');
            assert.equal(expanded(), false);
            await click('← Previous');
            assert.equal(expanded(), false);

            await scrub(5);
            await click('See details', previewElement());
            await scrub(0);
            assert.equal(expanded(), false, 'slider rewind restores the earlier closed quote');
            await selectMilestone(5);
            await click('See details', previewElement());
            await selectMilestone(0);
            assert.equal(expanded(), false, 'milestone buttons restore the earlier closed quote');

            // These two scenarios share the same initial fixture and timestamp.
            await click('See details', previewElement());
            await choose('Quote update during preparation');
            assert.equal(expanded(), false);

            await choose('Manual deposit from network');
            await click('Next →');
            await click('Next →');
            assert.equal(expanded(), false);
            await toggleDepositDetails();
            assert.equal(expanded(), true);
            await toggleDepositDetails();
            assert.equal(expanded(), false);
            await click('Next →');
            assert.equal(expanded(), true);
            await toggleDepositDetails();
            await click('← Previous');
            assert.equal(expanded(), false);
            await click('Next →');
            assert.equal(expanded(), true);
            await toggleDepositDetails();
            await scrub(12);
            await scrub(20);
            assert.equal(expanded(), true, 'slider navigation restores a snapshot whose quote starts open');
            await toggleDepositDetails();
            await selectMilestone(12);
            await selectMilestone(20);
            assert.equal(expanded(), true, 'milestone navigation restores a snapshot whose quote starts open');
        }
        await chooseMode(container, 'component');
        assert.equal(expanded(), true);
        assert.equal(scenarios[0].milestones[0].snapshot.quoteState.expanded, false);
        assert.deepEqual(forbidden, []);
    } finally {
        await act(async () => root.unmount());
    }
});


test('shared deposit controls retain callbacks in production', async () => {
    const container = document.getElementById('root');
    const root = createRoot(container);
    const calls = [];
    try {
        const card = { title: 'Wallet transfer', subtitle: 'Connect a wallet', onClick: () => calls.push('method') };
        await act(async () => root.render(React.createElement(MethodCard, card)));
        await act(async () => container.querySelector('button').click());
        for (const state of [{ loading: true }, { disabled: true }]) {
            await act(async () => root.render(React.createElement(MethodCard, { ...card, ...state })));
            await act(async () => container.querySelector('button').click());
        }
        await act(async () => root.render(React.createElement(PanelHeaderView, {
            canGoBack: true, showClose: true, onBack: () => calls.push('back'), onClose: () => calls.push('close'),
        })));
        await act(async () => {
            container.querySelector('[aria-label="Back"]').click();
            container.querySelector('[aria-label="Close"]').click();
        });
        const button = { isValid: true, isSubmitting: false, depositAddress: '0xsynthetic', onCopy: () => calls.push('copy'), onRetry: () => calls.push('retry'), onDepositMore: () => calls.push('more') };
        for (const state of [{ showDepositInfo: true }, { hasDepositError: true }, { isCompleted: true }]) {
            await act(async () => root.render(React.createElement(DepositAddressFormButtonView, { ...button, ...state })));
            await act(async () => container.querySelector('button').click());
        }
        assert.deepEqual(calls, ['method', 'back', 'close', 'copy', 'retry', 'more']);
    } finally {
        await act(async () => root.unmount());
    }
});

test('shared production wallet actions keep live callbacks outside the preview boundary', async () => {
    const root = createRoot(document.getElementById('root'));
    const calls = [];
    const click = async (text) => {
        const button = [...document.querySelectorAll('button')].find(
            (b) => b.textContent === text,
        );
        assert.ok(button, text);
        await act(async () => button.click());
    };
    try {
        await act(async () =>
            root.render(
                React.createElement(ConnectWalletView, {
                    onConnect: () => calls.push('connect'),
                }),
            ),
        );
        await click('Send from wallet');
        await act(async () =>
            root.render(
                React.createElement(SendTransactionView, {
                    handleClick: () => calls.push('send'),
                }),
            ),
        );
        await click('Swap now');
        await act(async () =>
            root.render(
                React.createElement(SendTransactionView, {
                    gaslessUnavailable: true,
                    gaslessFailureStage: 'deposit',
                    retryGasless: () => calls.push('retry'),
                    switchToStandard: () => calls.push('standard'),
                }),
            ),
        );
        await click('Try again');
        await click('Switch to standard transfer');
        for (const provider of ['Hyperliquid', 'Polymarket']) {
            await act(async () =>
                root.render(
                    React.createElement(SpecializedWithdrawalView, {
                        provider,
                        network:
                            scenarios[0].milestones[0].snapshot.swap
                                .source_network,
                        isConnected: true,
                        accountMismatch: false,
                        handleWithdraw: () => calls.push(provider),
                    }),
                ),
            );
            await click(`Withdraw from ${provider}`);
        }
        assert.deepEqual(calls, [
            'connect',
            'send',
            'retry',
            'standard',
            'Hyperliquid',
            'Polymarket',
        ]);
    } finally {
        await act(async () => root.unmount());
    }
});

test('shared gas, slippage, copy, network and confirmation controls retain production callbacks', async () => {
    const container = document.getElementById('root');
    const root = createRoot(container);
    const calls = [];
    const click = async (label) => {
        const button = [...container.querySelectorAll('button'), ...container.querySelectorAll('div[class*="cursor-pointer"]')].find((b) => b.textContent.trim() === label || b.getAttribute('aria-label') === label);
        assert.ok(button, label);
        await act(async () => button.click());
    };
    try {
        await act(async () => root.render(React.createElement(GasFeeView, {
            isGaslessCapable: true, gaslessEnabled: false, gasFeeInUsd: 0.005,
            setGaslessEnabled: (enabled) => calls.push(['gasless', enabled]),
        })));
        assert.ok(container.textContent.includes('<$0.01'));
        await click('Gasless transfer');

        function SlippageExample() {
            const [slippage, setSlippage] = React.useState(undefined);
            const [autoSlippage, setAutoSlippage] = React.useState(false);
            return React.createElement(SlippageView, { quoteData: scenarios[0].milestones[0].snapshot.quote, slippage, autoSlippage, setSlippage: (value) => { calls.push(['slippage', value]); setSlippage(value); }, setAutoSlippage });
        }
        await act(async () => root.render(React.createElement(SlippageExample)));
        await act(async () => container.querySelector('[data-attr="edit-slippage"]').click());
        await click('1.00%');
        assert.ok(container.textContent.includes('1.00'));
        await click('Auto');

        await act(async () => root.render(React.createElement(ManualDepositButtonView, { onCopy: () => calls.push(['deposit-copy']) })));
        await click('Copy deposit address');
        await act(async () => root.render(React.createElement(CopyButtonView, { handleCopyClick: () => calls.push(['inline-copy']) })));
        await act(async () => container.querySelector('button > div').click());
        await act(async () => root.render(React.createElement(ConfirmationContent, { submitText: 'Continue', dismissText: 'Cancel', onConfirm: () => calls.push(['confirm']), onDismiss: () => calls.push(['cancel']) })));
        await click('Continue');
        await click('Cancel');
        assert.deepEqual(calls, [['gasless', true], ['slippage', 0.01], ['slippage', undefined], ['deposit-copy'], ['inline-copy'], ['confirm'], ['cancel']]);
        assert.deepEqual(forbidden, []);
    } finally {
        await act(async () => root.unmount());
    }
});

test('production slippage and snapshots render the same presenter, including high/custom warnings', async () => {
    const container = document.getElementById('root');
    const root = createRoot(container);
    const snapshot = scenarios[0].milestones[0].snapshot;
    const row = () => container.querySelector('[data-attr="edit-slippage"]').parentElement.parentElement;
    const signature = () => ({ text: row().textContent, classes: row().className, icons: [...row().querySelectorAll('svg')].map((e) => e.outerHTML) });
    try {
        await act(async () => root.render(React.createElement(ProductionSlippage, { quoteData: snapshot.quote, values: {} })));
        const production = signature();
        await act(async () => root.render(preview(snapshot, 0)));
        assert.deepEqual(signature(), production);
        await act(async () => root.render(preview({ ...snapshot, quoteState: { ...snapshot.quoteState, expanded: true, gaslessCapable: true, gasless: true, slippage: { slippage: 0.05, autoSlippage: false } } }, 0)));
        assert.ok(row().textContent.includes('High slippage'));
        assert.ok(row().textContent.includes('5.00%'));
        assert.equal(container.querySelector('[aria-label="Gasless transfer"]').getAttribute('aria-checked'), 'true');
        await act(async () => root.render(preview(snapshot, 0)));
        assert.deepEqual(signature(), production);
        assert.deepEqual(forbidden, []);
    } finally {
        await act(async () => root.unmount());
    }
});

const frontendMilestone = (scenario, milestone) => scenarios.find(s => s.id === scenario).milestones.find(m => m.id === milestone);

const processingElement = (s) => {
    const input = s.details.transactions.find(transaction => transaction.type === 'input');
    return React.createElement(ProcessingView, {
        swapBasicData: s.swap, swapDetails: s.details, refuel: s.refuel, flow: snapshotFlow(s),
        resolved: phase(s), depositActions: s.depositActions, quote: s.quote,
        stepTransactions: s.stepTransactions,
        isDepositFlow: s.isDepositFlow,
        transactionHash: input?.transaction_hash || s.storedWalletTransaction?.hash,
        inputConfirmations: input?.confirmations,
        inputMaxConfirmations: input?.max_confirmations,
        elapsedTime: null, failedPanel: null,
    });
};

test('transaction icons belong to their steps and use the correct network and hash', () => {
    const cases = [
        ['wallet-success', 'publishing', [[0, 'input', 'source']]],
        ['wallet-success', 'completed', [[0, 'input', 'source'], [1, 'output', 'destination']]],
        ['frontend-permit2', 'input', []],
        ['frontend-permit2', 'finalizing', [[3, 'input', 'destination']]],
        ['frontend-permit2', 'completed', [[2, 'input', 'source'], [3, 'output', 'destination']]],
        ['refuel', 'complete', [[0, 'input', 'source'], [1, 'output', 'destination'], [2, 'refuel', 'destination']]],
        ['refund', 'refunded', [[0, 'input', 'source'], [2, 'refund', 'source']]],
    ];
    for (const [scenario, milestone, expected] of cases) {
        const original = frontendMilestone(scenario, milestone).snapshot;
        const snapshot = {
            ...original,
            swap: { ...original.swap,
                source_network: { ...original.swap.source_network, transaction_explorer_template: 'https://source.example.invalid/tx/{0}' },
                destination_network: { ...original.swap.destination_network, transaction_explorer_template: 'https://destination.example.invalid/tx/{0}' },
            },
            storedWalletTransaction: { ...original.storedWalletTransaction, hash: 'input/hash' },
            details: { ...original.details, transactions: original.details.transactions.map(transaction => ({
                ...transaction, transaction_hash: `${transaction.type}/hash`,
            })) },
        };
        const container = document.createElement('div');
        container.innerHTML = renderToStaticMarkup(processingElement(snapshot));
        const rows = container.querySelectorAll('li');
        assert.equal(container.querySelectorAll('[data-step-transaction]').length, expected.length, `${scenario}/${milestone}`);
        for (const [index, type, network] of expected) {
            const link = rows[index].querySelector('a[data-step-transaction]');
            assert.ok(link, `${scenario}/${milestone}/${type}`);
            assert.equal(link.href, `https://${network}.example.invalid/tx/${type}%2Fhash`);
            assert.equal(link.target, '_blank');
            assert.equal(link.rel, 'noopener noreferrer');
            assert.match(link.getAttribute('aria-label'), /^View transaction: .+/);
            assert.equal(link.textContent, '', 'the row uses an icon instead of an inline text link');
            assert.ok(link.querySelector('svg[aria-hidden="true"]'));
        }
        assert.doesNotMatch(container.textContent, /View in explorer|Transaction:/);
    }

    const original = frontendMilestone('wallet-success', 'completed').snapshot;
    for (const snapshot of [
        { ...original, details: { ...original.details, transactions: original.details.transactions.map(transaction => ({ ...transaction, transaction_hash: '' })) } },
        { ...original, swap: { ...original.swap,
            source_network: { ...original.swap.source_network, transaction_explorer_template: '' },
            destination_network: { ...original.swap.destination_network, transaction_explorer_template: '' },
        } },
    ]) {
        const container = document.createElement('div');
        container.innerHTML = renderToStaticMarkup(processingElement(snapshot));
        assert.equal(container.querySelector('[data-step-transaction]'), null, 'no icon without both a hash and explorer URL');
    }
});

test('token swaps show a shared execution transaction only on the receive step', () => {
    for (const scenario of ['frontend-permit2', 'frontend-approved', 'frontend-gasless-success']) {
        const original = frontendMilestone(scenario, 'completed').snapshot;
        for (const depositActions of [original.depositActions, undefined]) {
            const snapshot = {
                ...original,
                depositActions,
                details: { ...original.details, transactions: original.details.transactions.map(transaction => ({
                    ...transaction, transaction_hash: 'shared-execution-hash',
                })) },
            };
            const container = document.createElement('div');
            container.innerHTML = renderToStaticMarkup(processingElement(snapshot));
            const rows = [...container.querySelectorAll('li')];
            const links = container.querySelectorAll('a[data-step-transaction]');
            assert.equal(links.length, 1, scenario);
            assert.equal(links[0].closest('li'), rows.at(-1), 'only the receive step links to the shared execution');
            assert.equal(links[0].href, 'https://explorer.example.invalid/tx/shared-execution-hash');
            if (scenario === 'frontend-permit2' && depositActions) {
                assert.match(rows[0].textContent, /Approve token/);
                assert.match(rows[1].textContent, /Sign to swap/);
                assert.match(rows[2].textContent, /Confirm swap/);
                assert.equal(rows.length, 4, 'the separate approval and signing steps remain');
            }
        }
    }
});

test('execution links remain available for distinct transactions and incomplete receipts', () => {
    const original = frontendMilestone('frontend-permit2', 'completed').snapshot;
    const shared = {
        ...original,
        details: { ...original.details, transactions: original.details.transactions.map(transaction => ({
            ...transaction, transaction_hash: 'shared-execution-hash',
        })) },
    };
    const cases = [
        ['distinct execution hashes', { ...shared, details: { ...shared.details, transactions: shared.details.transactions.map(transaction => ({
            ...transaction, transaction_hash: `${transaction.type}-hash`,
        })) } }, [true, true]],
        ['different networks', { ...shared, swap: { ...shared.swap, destination_network: {
            ...shared.swap.destination_network, name: 'OTHER_NETWORK',
        } } }, [true, true]],
        ['deposit flow', { ...shared, isDepositFlow: true }, [true, true]],
        ['deposit address', { ...shared, swap: { ...shared.swap, use_deposit_address: true } }, [true, true]],
        ['missing output hash', { ...shared, details: { ...shared.details, transactions: shared.details.transactions.map(transaction => ({
            ...transaction, transaction_hash: transaction.type === 'output' ? '' : transaction.transaction_hash,
        })) } }, [false, true]],
        ['missing output explorer', { ...shared, swap: { ...shared.swap, destination_network: {
            ...shared.swap.destination_network, transaction_explorer_template: '',
        } } }, [false, true]],
        ['pending execution', frontendMilestone('frontend-permit2', 'input').snapshot, [false, false]],
        ['failed receive', { ...shared, details: { ...shared.details, status: 'failed', transactions: shared.details.transactions.filter(transaction => transaction.type === 'input') } }, [false, false]],
    ];
    for (const [label, snapshot, expected] of cases) {
        const container = document.createElement('div');
        container.innerHTML = renderToStaticMarkup(processingElement(snapshot));
        const executionRows = [...container.querySelectorAll('li')].slice(-2);
        assert.deepEqual(executionRows.map(row => !!row.querySelector('a[data-step-transaction]')), expected, label);
    }
});

test('approval receipts stay on their own step during wallet execution, processing and completion', () => {
    const approval = { hash: 'approval-hash', timestamp: 1, explorerUrl: 'https://approval.example.invalid/tx/approval-hash' };
    for (const milestone of ['approval-pending', 'signing', 'publishing', 'input', 'completed']) {
        const original = frontendMilestone('frontend-permit2', milestone);
        const snapshot = { ...original.snapshot, stepTransactions: { approve_permit2: approval } };
        const container = document.createElement('div');
        container.innerHTML = renderToStaticMarkup(['input', 'completed'].includes(milestone)
            ? processingElement(snapshot)
            : React.createElement(SendTransactionView, {
                depositActions: snapshot.depositActions, stepTransactions: snapshot.stepTransactions,
                quote: snapshot.quote, loading: snapshot.wallet.pending, actionStateText: snapshot.wallet.label,
            }));
        const rows = container.querySelectorAll('li');
        const approvalLink = rows[0].querySelector('a[data-step-transaction]');
        assert.ok(approvalLink, milestone);
        assert.match(rows[0].textContent, /Approve token/);
        assert.equal(approvalLink.href, approval.explorerUrl);
        assert.equal(rows[1].querySelector('a'), null, 'signatures are not transactions');
        if (milestone === 'input' || milestone === 'completed') {
            assert.equal(rows[2].querySelector('a'), null, 'shared execution is not linked twice');
            assert.equal(!!rows[3].querySelector('a[data-step-transaction]'), milestone === 'completed', 'the upcoming receive step has no link');
        }
        container.innerHTML = renderToStaticMarkup(preview(snapshot, original.at));
        const previewLink = container.querySelector('li a[data-step-transaction]');
        assert.ok(previewLink, milestone);
        assert.equal(previewLink.hasAttribute('href'), false, 'approval links are inert in previews too');
    }
});

test('receive links appear when loading and stay mounted through completion', async () => {
    const root = createRoot(document.getElementById('root'));
    const approval = { hash: 'approval-hash', timestamp: 1, explorerUrl: 'https://approval.example.invalid/tx/approval-hash' };
    try {
        for (const scenario of ['frontend-permit2', 'frontend-gasless-success']) {
            const completed = frontendMilestone(scenario, 'completed').snapshot;
            const input = completed.details.transactions.find(transaction => transaction.type === 'input');
            for (const depositActions of [completed.depositActions, undefined]) {
                const snapshot = {
                    ...completed, depositActions,
                    gaslessAuthorization: scenario === 'frontend-gasless-success' ? { status: 'published' } : undefined,
                    stepTransactions: { approve_permit2: approval },
                    storedWalletTransaction: { hash: input.transaction_hash, timestamp: 1 },
                    inputTxStatusFromApi: 'pending',
                };
                const knownAtomicWorkflow = !!depositActions?.some(action => action.step === 'publish') || !!snapshot.gaslessAuthorization;
                let executionLink;
                let receiveRow;
                let approvalLink;
                for (const [details, hasLink] of [
                    [{ ...completed.details, status: 'user_transfer_pending', transactions: [] }, false],
                    [{ ...completed.details, status: 'user_transfer_pending', transactions: [{ ...input, status: 'pending', confirmations: 0 }] }, false],
                    [{ ...completed.details, transactions: [input] }, true],
                    [completed.details, true],
                ]) {
                    await act(async () => root.render(processingElement({ ...snapshot, details })));
                    const rows = [...document.querySelectorAll('li')];
                    const link = rows.at(-1).querySelector('a[data-step-transaction]');
                    const outputHash = details.transactions.find(transaction => transaction.type === 'output')?.transaction_hash;
                    const inputLink = rows.at(-2).querySelector('a[data-step-transaction]');
                    const expectsInputLink = !knownAtomicWorkflow && !outputHash;
                    assert.equal(!!inputLink, expectsInputLink, 'missing action history retains the input link until a shared receipt is proven');
                    const currentApprovalLink = rows[0].querySelector('a[data-step-transaction]');
                    assert.equal(currentApprovalLink.href, approval.explorerUrl);
                    if (approvalLink) assert.equal(currentApprovalLink, approvalLink, 'the approval link remains mounted');
                    else approvalLink = currentApprovalLink;
                    if (!hasLink || (!knownAtomicWorkflow && !outputHash)) {
                        assert.equal(link, null, `${scenario}: the upcoming receive step has no link`);
                        assert.equal(document.querySelectorAll('a[data-step-transaction]').length, expectsInputLink ? 2 : 1, 'approval and any known input receipt remain available');
                        continue;
                    }
                    assert.ok(link, `${scenario}: the loading or completed receive step has the execution link`);
                    assert.equal(link.href, `https://explorer.example.invalid/tx/${input.transaction_hash}`);
                    assert.equal(document.querySelectorAll('a[data-step-transaction]').length, 2, 'approval and execution keep separate links');
                    if (executionLink) {
                        assert.equal(link, executionLink, 'the existing execution link stays mounted');
                        assert.equal(link.closest('li'), receiveRow);
                        assert.equal(rows[0].querySelector('a[data-step-transaction]'), approvalLink);
                    } else {
                        executionLink = link;
                        receiveRow = rows.at(-1);
                    }
                }
            }
        }
    } finally {
        await act(async () => root.unmount());
    }
});

test('saved approval receipts survive missing action history and sign-only processing', () => {
    const original = frontendMilestone('frontend-permit2', 'completed').snapshot;
    const approval = { hash: 'approval-hash', timestamp: 1, explorerUrl: 'https://approval.example.invalid/tx/approval-hash' };
    for (const depositActions of [undefined, [], [{ step: 'sign', status: 'completed' }], [{ step: 'publish', status: 'completed' }]]) {
        const container = document.createElement('div');
        container.innerHTML = renderToStaticMarkup(processingElement({
            ...original, depositActions, stepTransactions: { approve_permit2: approval },
        }));
        const rows = [...container.querySelectorAll('li')];
        assert.equal(rows.length, 3, 'approval, execution and receipt remain visible');
        assert.equal(rows[0].querySelector('a[data-step-transaction]').href, approval.explorerUrl);
        assert.match(rows[0].textContent, /Approve token/);
        assert.equal(rows[1].querySelector('a'), null);
        assert.ok(rows[2].querySelector('a[data-step-transaction]'));
        assert.equal(container.querySelectorAll('a[data-step-transaction]').length, 2);
    }
});

test('a submitted approval has a step link before the API reveals the rest of the workflow', () => {
    const original = frontendMilestone('frontend-permit2', 'approval-pending').snapshot;
    const container = document.createElement('div');
    container.innerHTML = renderToStaticMarkup(React.createElement(SendTransactionView, {
        depositActions: original.depositActions.slice(0, 1), loading: true,
        stepTransactions: { approve_permit2: { hash: 'approval', timestamp: 1, explorerUrl: 'https://approval.example.invalid/tx/approval' } },
    }));
    assert.equal(container.querySelectorAll('li').length, 1);
    assert.equal(container.querySelector('a[data-step-transaction]').href, 'https://approval.example.invalid/tx/approval');
    container.innerHTML = renderToStaticMarkup(React.createElement(SendTransactionView, {
        depositActions: original.depositActions.slice(0, 1), loading: true, actionStateText: 'Confirming approval',
        stepTransactions: { approve_permit2: { hash: 'approval', timestamp: 1, explorerUrl: '' } },
    }));
    assert.match(container.textContent, /Confirming approval/, 'a network without an explorer still shows wallet progress');
});


test('completed token swaps use the actual output and do not invent missing action history', async () => {
    const original = frontendMilestone('frontend-permit2', 'completed').snapshot;
    const snapshot = {
        ...original,
        depositActions: undefined,
        details: { ...original.details, transactions: original.details.transactions.map(transaction =>
            transaction.type === 'output' ? { ...transaction, amount: 0.0395 } : transaction) },
    };
    const container = document.getElementById('root');
    const root = createRoot(container);
    try {
        await act(async () => root.render(preview(snapshot, 90)));
        const card = container.querySelector('[data-steps-panel]');
        assert.match(container.textContent, /0\.0395 ETH/, 'summary shows the actual received amount');
        assert.match(card.textContent, /Transfer complete/);
        assert.equal(card.querySelectorAll('li').length, 2, 'receipts show deposit and delivery even without wallet action history');
        assert.doesNotMatch(card.textContent, /Approve token|Sign to swap|Confirm swap/);
        assert.match(card.querySelectorAll('li')[1].textContent, /0\.0395 ETH was sent to your address/);
        const transaction = card.querySelectorAll('li')[1].querySelector('a[data-step-transaction]');
        assert.match(transaction.getAttribute('aria-label'), /^View transaction:/);
        assert.equal(transaction.hasAttribute('href'), false, 'preview transaction links remain read-only');
        assert.doesNotMatch(card.textContent, /4 of 4/);

        await act(async () => root.render(preview({ ...snapshot, depositActions: original.depositActions }, 90)));
        const steps = container.querySelector('[aria-label="Progress"]');
        assert.match(steps.textContent, /Received 0\.0395 ETH/);
        assert.doesNotMatch(steps.textContent, /0\.0396 ETH/);
        assert.equal(steps.querySelectorAll('.lucide-check').length, 4);
    } finally {
        await act(async () => root.unmount());
    }
});

test('live sign-only token swaps keep the deposit and delivery receipt through completion', async () => {
    const root = createRoot(document.getElementById('root'));
    const pending = frontendMilestone('frontend-gasless-success', 'output-pending').snapshot;
    const completed = frontendMilestone('frontend-gasless-success', 'completed').snapshot;
    try {
        await act(async () => root.render(processingElement(pending)));
        const steps = document.querySelector('[aria-label="Progress"]');
        assert.equal(steps.querySelectorAll('li').length, 2);

        for (const depositActions of [
            completed.depositActions,
            completed.depositActions.map(action => ({ ...action, status: 'action_required' })),
            undefined,
            [],
        ]) {
            await act(async () => root.render(processingElement({ ...completed, depositActions })));
            const panel = document.querySelector('[data-steps-panel]');
            assert.equal(panel.querySelector('[aria-label="Progress"]'), steps, 'completion preserves the existing transaction timeline');
            assert.match(panel.textContent, /Transfer complete/);
            const rows = steps.querySelectorAll('li');
            assert.equal(rows.length, 2);
            assert.match(rows[0].textContent, /Deposit confirmed/);
            assert.match(rows[1].textContent, /0\.0396 ETH was sent to your address/);
            assert.equal(steps.querySelectorAll('.lucide-check').length, 2);
            assert.doesNotMatch(panel.textContent, /Approve token|Sign to swap|Confirm swap/);
            const links = panel.querySelectorAll('a[data-step-transaction]');
            assert.equal(links.length, 1);
            assert.equal(links[0].closest('li'), rows[1], 'the shared transaction belongs to the final receipt row');
            assert.ok(links[0].hasAttribute('href'), 'the live link remains usable');
        }
    } finally {
        await act(async () => root.unmount());
    }
});

test('completed stablecoin swaps display token precision instead of all on-chain decimals', async () => {
    const root = createRoot(document.getElementById('root'));
    const original = frontendMilestone('frontend-gasless-success', 'completed').snapshot;
    const token = { ...original.swap.destination_token, asset: 'USDe', symbol: 'USDe', decimals: 18, precision: 6, price_in_usd: 1 };
    const snapshot = {
        ...original,
        swap: { ...original.swap, requested_amount: '3.177233', destination_token: token },
        quote: { ...original.quote, destination_token: token, receive_amount: 3.169000329540956, min_receive_amount: 3.0897734018538467 },
        details: { ...original.details, transactions: original.details.transactions.map(tx => ({ ...tx, amount: tx.type === 'output' ? 3.169000329540956 : 3.177233 })) },
    };
    try {
        for (const usdMode of [false, true]) {
            await act(async () => root.render(preview({ ...snapshot, usdMode }, 90)));
            const container = document.getElementById('root');
            assert.match(container.textContent, /3\.169 USDe/);
            assert.match(container.querySelector('[data-quote-transition]').textContent, /3\.089773 USDe/);
            assert.doesNotMatch(container.textContent, /3\.169000329540956|3\.0897734018538467/);
        }
        assert.equal(snapshot.quote.min_receive_amount, 3.0897734018538467, 'only display formatting changes');
        assert.equal(snapshot.details.transactions.find(tx => tx.type === 'output').amount, 3.169000329540956);
    } finally {
        await act(async () => root.unmount());
    }
});

test('token swaps retain the refuel amount and receipt when delivery completes', async () => {
    const native = frontendMilestone('frontend-native', 'publishing').snapshot;
    const refuelComplete = frontendMilestone('refuel', 'complete').snapshot;
    const snapshot = {
        ...native,
        refuel: refuelComplete.refuel,
        details: {
            ...refuelComplete.details,
            transactions: refuelComplete.details.transactions.map(transaction => ({
                ...transaction,
                amount: transaction.type === 'input' ? Number(native.swap.requested_amount) : transaction.amount,
                transaction_hash: `${transaction.type}/hash`,
            })),
        },
    };
    const container = document.getElementById('root');
    const root = createRoot(container);
    try {
        for (const depositActions of [
            native.depositActions.map(action => ({ ...action, status: 'completed' })),
            undefined,
        ]) {
            const completed = { ...snapshot, depositActions };
            const pending = {
                ...completed,
                details: {
                    ...completed.details,
                    transactions: completed.details.transactions.filter(transaction => transaction.type !== 'refuel'),
                },
            };
            assert.equal(phase(pending).phase, SwapPhase.SettlingOutput);
            await act(async () => root.render(processingElement(pending)));
            assert.match(container.querySelectorAll('li')[2].textContent, /Sending ETH to your address/);

            assert.equal(phase(completed).phase, SwapPhase.Completed);
            await act(async () => root.render(processingElement(completed)));
            const rows = container.querySelectorAll('li');
            assert.equal(rows.length, 3, 'deposit, output and refuel remain visible with or without wallet action history');
            const refuelRow = rows[2];
            assert.equal(refuelRow.textContent, `${snapshot.refuel.amount} ${snapshot.refuel.token.asset} was sent to your address`);
            const link = refuelRow.querySelector('a[data-step-transaction]');
            assert.equal(link.href, 'https://explorer.example.invalid/tx/refuel%2Fhash');
            assert.equal(link.target, '_blank');
            assert.ok(refuelRow.querySelector('.lucide-check'), 'the delivered refuel is marked complete');
        }
    } finally {
        await act(async () => root.unmount());
    }
});


test('screen changes keep the quote, recipient and minimum receive amount visible', async () => {
    const container = document.getElementById('root');
    const root = createRoot(container);
    try {
        for (const id of ['wallet-success', 'wallet-same-network', 'gasless-success', 'refuel']) {
            const scenario = scenarios.find(s => s.id === id);
            const ready = scenario.milestones.find(m => phase(m.snapshot).showWithdrawScreen);
            const processing = scenario.milestones.find(m => !phase(m.snapshot).showWithdrawScreen);
            for (const mode of ['component', 'modal']) {
                await act(async () => root.render(preview(ready.snapshot, ready.at, mode)));
                for (const milestone of [processing, ready, processing, scenario.milestones.at(-1), ready]) {
                    await act(async () => root.render(preview(milestone.snapshot, milestone.at, mode)));
                    const compact = !phase(milestone.snapshot).showWithdrawScreen;
                    const quote = container.querySelector('[data-quote-transition]');
                    assert.ok(quote);
                    assert.equal(quote.closest('[hidden], [inert], [aria-hidden="true"]'), null);
                    const recipient = quote.querySelector('[data-recipient-address]');
                    assert.ok(recipient);
                    assert.equal(recipient.closest('[hidden], [inert], [aria-hidden="true"]'), null);
                    const minimum = [...quote.querySelectorAll('label')].find(label => label.textContent === 'Receive at least');
                    assert.ok(minimum);
                    assert.equal(minimum.closest('[hidden], [inert], [aria-hidden="true"]'), null);
                    const disclosure = quote.querySelector('[aria-label="See details"]');
                    assert.ok(disclosure);
                    assert.equal(!!disclosure.closest('[aria-hidden="true"][inert]'), compact);
                    assert.equal(container.querySelectorAll('[data-quote-transition]').length, 1);
                    assert.equal(container.querySelectorAll('[data-steps-panel]').length, compact ? 1 : 0);
                }
            }
        }
    } finally {
        await act(async () => root.unmount());
    }
});


test('gasless failure reasons replace the generic failed-step description without a separate message', async () => {
    const root = createRoot(document.getElementById('root'));
    const reasons = {
        expired: 'The deposit authorization expired before it was broadcast.',
        insufficient: 'Your balance is insufficient to complete this deposit.',
        rejected: 'The deposit was rejected.',
    };
    try {
        for (const mode of ['component', 'modal']) {
            for (const [status, reason] of Object.entries(reasons)) {
                const milestone = frontendMilestone(`gasless-${status}`, 'failed');
                await act(async () => root.render(preview(milestone.snapshot, milestone.at, mode)));
                const container = document.getElementById('root');
                const failedStep = container.querySelector('[aria-label="Progress"] li');
                assert.equal(failedStep.textContent, `The transfer failed${reason}`);
                assert.equal(container.textContent.split(reason).length - 1, 1, 'show the specific reason only once');
                assert.doesNotMatch(container.textContent, /Something went wrong while processing|please contact our support|Gasless deposit failed/);
                const actions = container.querySelector('[data-wallet-execution-panel="controls"]');
                assert.equal(actions.textContent, 'Try againSwitch to standard transfer', 'retry area contains only its actions');
            }
            const retry = frontendMilestone('gasless-expired', 'retry');
            await act(async () => root.render(preview(retry.snapshot, retry.at, mode)));
            assert.doesNotMatch(document.getElementById('root').textContent, /The deposit was rejected|The deposit authorization expired|Your balance is insufficient/);
        }
    } finally {
        await act(async () => root.unmount());
    }
});

test('unknown failures keep the generic support message and working support action', async () => {
    const root = createRoot(document.getElementById('root'));
    const input = frontendMilestone('input-failure', 'failed').snapshot;
    const withoutHash = {
        ...input,
        storedWalletTransaction: undefined,
        details: { ...input.details, transactions: input.details.transactions.map(transaction => ({ ...transaction, transaction_hash: '' })) },
    };
    let supportCalls = 0;
    try {
        for (const snapshot of [input, withoutHash, frontendMilestone('output-failure', 'failed').snapshot]) {
            await act(async () => root.render(React.cloneElement(processingElement(snapshot), {
                onGetHelp: () => supportCalls++,
                inputFailureMessage: gaslessFailureMessage(undefined),
            })));
            const container = document.getElementById('root');
            assert.match(container.textContent, /Something went wrong while processing the transfer\./);
            const support = [...container.querySelectorAll('span')].find(span => span.textContent.trim() === 'please contact our support.');
            assert.ok(support.closest('li'), 'support stays in the failed step');
            await act(async () => support.click());
        }
        assert.equal(supportCalls, 3);
        assert.equal(gaslessFailureMessage(undefined), undefined, 'missing reasons use the shared fallback');
        assert.equal(gaslessFailureMessage('unknown'), undefined, 'unrecognized reasons use the shared fallback');
    } finally {
        await act(async () => root.unmount());
    }
});

test('production critical-amount confirmation resumes through its dedicated callback', async () => {
    const root = createRoot(document.getElementById('root'));
    const calls = [];
    try {
        await act(async () => root.render(React.createElement(SendTransactionView, {
            showCriticalMarketPriceImpactButtons: true,
            depositActions: frontendMilestone('frontend-critical', 'critical').snapshot.depositActions,
            handleClick: () => calls.push('start'),
            handleCriticalContinue: () => calls.push('continue'),
        })));
        const button = [...document.querySelectorAll('button')].find(b => b.textContent === 'Continue anyway');
        await act(async () => button.click());
        assert.deepEqual(calls, ['continue']);
    } finally {
        await act(async () => root.unmount());
    }
});

test.after(() => {
    globalThis.setInterval = originalInterval;
    dom.window.close();
    rmSync(temporary, { recursive: true, force: true });
});
