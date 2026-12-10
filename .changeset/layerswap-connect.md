---
"@layerswap/ui-kit": major
"@layerswap/wallet-core": minor
"@layerswap/widget": patch
"@layerswap/wallet-evm": patch
"@layerswap/wallet-svm": patch
---

`@layerswap/ui-kit` now exports `<LayerswapConnect>`, a standalone multi-chain wallet picker with `modal`, `drawer`, and `inline` modes. Pass supported chains with `fromViemChain` or `defineChain`, and import `@layerswap/ui-kit/index.css`. The component accepts the widget's `version` and `theme` options. Call `connect()` through the component ref or the page-wide `useLayerswapConnect()` hook to get the selected wallet. Mount one Connect instance per page and use a separate page for the Layerswap widget.

**Breaking changes**

- Import shared UI components and types from `@layerswap/ui-kit/internal` in place of the former `/components` and `/types` entry points. The internal entry also contains the modal, drawer, panel, theme, and portal components shared with the widget.
- Import the former UI kit root exports `useCopyClipboard` and `useWindowDimensions` from `@layerswap/utils/react`.
- When migrating callers of the former `@layerswap/ui-kit/components` hook `useConnectModal()`, rename `start(provider)` to `connect(provider)` and `finish(wallet)` to `onFinish(wallet)`.

The UI kit major bump moves the fixed release group from `2.7.1` to `3.0.0`.

`@layerswap/wallet-core` exports the shared provider setup through `WalletProvidersRoot`, `WalletProviderWrappers`, and `useWalletProviderInits`. `WalletProvidersRoot` accepts a render function that receives the resolved providers.

`WalletProvider` gains `requiresNetworkTypes`. When passed an EVM provider, `<LayerswapConnect>` keeps it if the host configures an EVM chain or supplies a wagmi config to that provider.

`@layerswap/wallet-svm` removes the wallet-specific Eclipse and SOON allowlists. The adapter uses the configured Solana-family networks for connected wallets.

`@layerswap/wallet-evm` exports `findEthereumNetwork`, which `@layerswap/wallet-paradex` now uses.
