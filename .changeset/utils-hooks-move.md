---
"@layerswap/utils": minor
"@layerswap/ui-kit": major
"@layerswap/wallet-core": major
---

**New:** The `useCopyClipboard` and `useWindowDimensions` React hooks moved here from `@layerswap/ui-kit` — import them from `@layerswap/utils/react`. `react` is now an optional peer dependency (only the hooks require it; the root utility entry point stays React-free).

**Breaking:** Import UI components and types from `@layerswap/ui-kit` instead of the removed `@layerswap/ui-kit/components` and `@layerswap/ui-kit/types` entry points. The hooks above are no longer exported from the UI-kit root.

**Breaking:** `AppNetworkAdapter` and `defineNetworkAdapter` are removed from `@layerswap/wallet-core`, along with the `networkAdapter` prop of `WalletProvidersRegistryProvider` and the `networkAdapter` argument of `WalletConnectionService.setNetworks`. Pass `LayerswapNetwork` objects from `@layerswap/widget-types` instead: map host network fields once at the integration boundary and set `type` to the network family (`NetworkType.EVM`, `NetworkType.Solana`, …). Custom address validation moves from the adapter's `validateAddress`/`formatAddress` to an `AddressUtilsProvider` from `@layerswap/utils`, registered with `registerAddressProviders` or declared as a wallet descriptor's `addressProvider`.
