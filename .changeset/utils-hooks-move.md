---
"@layerswap/utils": major
"@layerswap/ui-kit": major
"@layerswap/wallet-core": major
---

Import `useCopyClipboard` and `useWindowDimensions` from `@layerswap/utils/react`. That entry point also exports `useIsomorphicLayoutEffect`. React is an optional peer dependency of `@layerswap/utils`.

**Breaking changes**

- `@layerswap/wallet-core` removes `AppNetworkAdapter` and `defineNetworkAdapter`. Drop the `networkAdapter` prop from `WalletProvidersRegistryProvider` and the `networkAdapter` argument from `WalletConnectionService.setNetworks`. Pass `LayerswapNetwork` objects from `@layerswap/widget-types` with `type` set to the network family, such as `NetworkType.EVM` or `NetworkType.Solana`.
- When passing a network to `Address` or the address validation and formatting helpers, include both `name` and `type`. The exported `AddressNetwork` type represents this shape. For custom validation or formatting, provide an `AddressUtilsProvider` through `registerAddressProviders` or the wallet provider or descriptor's `addressProvider` field. The resolver matches providers by `networkType`. The optional `supportsNetwork` method lets a provider match additional networks.

`@layerswap/wallet-core` now exports `useWallet`, `providersForChains`, `networkNamesOfType`, and `createNetworkNamesGate`. The `getProvider` method returned by `useWallet()` accepts a `{ name }` object as its network argument. Import the new `WalletProviderEntry` type from `@layerswap/wallet-core/types`.
