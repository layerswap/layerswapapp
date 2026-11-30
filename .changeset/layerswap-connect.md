---
"@layerswap/ui-kit": major
"@layerswap/wallet-core": minor
"@layerswap/widget": patch
---

**New:** `<LayerswapConnect>` is a standalone multi-chain wallet connection component, exported from `@layerswap/ui-kit`. It has three modes (`modal`, `drawer`, `inline`), takes the chains to support (`fromViemChain` and `defineChain` help build them), reuses the widget's `version` and `theme` options, and exposes connected wallets through callbacks, a ref, and the page-wide `useLayerswapConnect()` hook. Import its stylesheet from `@layerswap/ui-kit/index.css`.

**Breaking:** everything `@layerswap/ui-kit` exported before now comes from `@layerswap/ui-kit/internal`. That entry also gains the widget's modal, drawer, panel, theme and portal-container building blocks, which moved there from `@layerswap/widget`.

`@layerswap/wallet-core` adds `WalletProvidersRoot`, `WalletProviderWrappers` and `useWalletProviderInits`, the provider setup the widget used internally.
