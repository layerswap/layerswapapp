---
"@layerswap/ui-kit": major
"@layerswap/wallet-core": minor
"@layerswap/widget": patch
"@layerswap/wallet-evm": patch
"@layerswap/wallet-svm": patch
---

**New:** `<LayerswapConnect>` is a standalone multi-chain wallet connection component, exported from `@layerswap/ui-kit`. It has three modes (`modal`, `drawer`, `inline`), takes the chains to support (`fromViemChain` and `defineChain` help build them), reuses the widget's `version` and `theme` options, and exposes connected wallets through callbacks, a ref, and the page-wide `useLayerswapConnect()` hook. Import its stylesheet from `@layerswap/ui-kit/index.css`.

**Breaking.** Existing `@layerswap/ui-kit` exports move to `@layerswap/ui-kit/internal`. That entry also gains the widget's modal, drawer, panel, theme and portal-container building blocks, which moved there from `@layerswap/widget`. When migrating `useConnectModal()` callers, rename `start(provider)` to `connect(provider)` and `finish(wallet)` to `onFinish(wallet)`.

The ui-kit major bumps the entire fixed release group from `2.7.1` to `3.0.0`. The group contains 15 packages, including ui-kit, the widget, wallet-core, the wallet adapters, the wallets bundle and utils.

`@layerswap/wallet-core` adds `WalletProvidersRoot`, `WalletProviderWrappers` and `useWalletProviderInits`, the provider setup the widget used internally.

`WalletProvider` gains `requiresNetworkTypes`; the EVM provider sets it unless it was given a wagmi config, so `<LayerswapConnect>` leaves it out for hosts without EVM chains. The Solana provider matches Eclipse and SOON wallets by wallet identity (so `okx-wallet` and `OKX Wallet` are the same wallet) and refuses to connect a wallet that supports none of the configured Solana networks.

`@layerswap/wallet-evm` exports `findEthereumNetwork`, which `@layerswap/wallet-paradex` now uses.
