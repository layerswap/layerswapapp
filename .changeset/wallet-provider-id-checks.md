---
"@layerswap/widget-types": minor
"@layerswap/wallets": major
---

`DefaultWalletProviderId` names the provider IDs returned by `getDefaultProviders()`. `WalletProviderId` remains as a deprecated alias, and `DEFAULT_WALLET_PROVIDER_IDS` provides the list at runtime. Default descriptor factories now return `DefaultWalletDescriptor` with a checked ID.

The CDN widget warns about unknown IDs in `walletProvidersConfig.include` or `.exclude`. It also warns when `.include` requests a provider whose required `walletDefaults` entry is missing.

**Breaking change.** Remove `DescriptorNetworkOptions` imports and `supportedNetworks` arguments passed to default descriptor factories. Descriptors now derive their networks from the configured chains and `supportedNetworkTypes`.
