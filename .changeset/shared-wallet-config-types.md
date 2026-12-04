---
"@layerswap/widget-types": major
"@layerswap/wallets": patch
"@layerswap/wallet-ton": patch
"@layerswap/wallet-imtbl-passport": major
---

**Breaking:** `WalletDefaults` now uses the same config types the wallet packages require: `walletConnect` needs `projectId`, `name`, `description`, `url` and `icons`; `ton` needs `tonApiKey` and `manifestUrl`; `immutablePassport` is an `ImtblPassportConfig`. Previously a partial WalletConnect config type-checked but reached the EVM provider without its app metadata.

`TonClientConfig` and `ImtblPassportConfig` are now defined in `@layerswap/widget-types` (still re-exported by `@layerswap/wallet-ton`, `@layerswap/wallet-imtbl-passport` and `@layerswap/wallets`), and `DefaultWalletConfig` is the same type as `WalletDefaults`. `@layerswap/wallet-imtbl-passport` now has a `@layerswap/widget-types` peer dependency.

`@layerswap/widget-types` adds `getNetworkRpcUrls(network)` (a network's `nodes`, falling back to `node_url`) and the `LayerswapNetworkWithTokens` type.
