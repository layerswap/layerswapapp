---
"@layerswap/widget-types": minor
"@layerswap/wallets": patch
---

`WalletProviderId` is renamed to `DefaultWalletProviderId`, since it lists the providers `getDefaultProviders()` emits rather than every possible wallet; `WalletProviderId` remains as a deprecated alias. `DEFAULT_WALLET_PROVIDER_IDS` lists the same ids at runtime. Every provider `getDefaultProviders()` returns, including the eager EVM provider, is now type-checked against it, and the default descriptor factories return `DefaultWalletDescriptor` with a checked id. The CDN widget warns in the console when `walletProvidersConfig` names an unknown id, or includes a provider that is unavailable because its `walletDefaults` entry is missing. The descriptor factories no longer take a `DescriptorNetworkOptions` (`supportedNetworks`) argument, and that type is removed; descriptors derive their networks from `supportedNetworkTypes`.
