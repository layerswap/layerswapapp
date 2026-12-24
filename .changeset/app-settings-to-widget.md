---
"@layerswap/utils": major
"@layerswap/widget": major
"@layerswap/widget-types": major
"@layerswap/wallet-bitcoin": patch
"@layerswap/wallet-evm": patch
"@layerswap/wallet-paradex": patch
"@layerswap/wallet-starknet": patch
"@layerswap/wallet-stellar": patch
"@layerswap/wallet-svm": patch
"@layerswap/wallet-ton": patch
"@layerswap/wallet-tron": patch
---

**Breaking:** `@layerswap/utils` no longer exports `AppSettings`; it now lives in `@layerswap/widget` (`@layerswap/widget/internal`). Wallet packages read the API environment through the new `isTestnetApi()`, `getApiVersion()` and `setApiVersion()` utilities instead. Setting `AppSettings.ApiVersion` in the widget keeps both in sync.

**Breaking:** Removed the deprecated `tonConfigs` widget config option. Pass it to `createTONProvider({ tonConfigs })` (or `ton` in `getDefaultProviders`) instead; the TON balance provider no longer falls back to the widget-level config.
