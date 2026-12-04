---
"@layerswap/utils": minor
"@layerswap/ui-kit": major
"@layerswap/wallet-core": major
---

**New:** The `useCopyClipboard` and `useWindowDimensions` React hooks moved here from `@layerswap/ui-kit` — import them from `@layerswap/utils/react`. `react` is now an optional peer dependency (only the hooks require it; the root utility entry point stays React-free).

**Breaking:** Import UI components and types from `@layerswap/ui-kit` instead of the removed `@layerswap/ui-kit/components` and `@layerswap/ui-kit/types` entry points. The hooks above are no longer exported from the UI-kit root.

**Breaking:** `AppNetworkAdapter` and `defineNetworkAdapter` are removed from `@layerswap/wallet-core`, along with the `networkAdapter` prop of `WalletProvidersRegistryProvider` and the `networkAdapter` argument of `WalletConnectionService.setNetworks`. Pass `LayerswapNetwork` objects from `@layerswap/widget-types` instead: map host network fields once at the integration boundary and set `type` to the network family (`NetworkType.EVM`, `NetworkType.Solana`, …). Custom address validation moves from the adapter's `validateAddress`/`formatAddress` to an `AddressUtilsProvider` from `@layerswap/utils`, registered with `registerAddressProviders` or declared as a wallet descriptor's `addressProvider`.

**Breaking:** `AddressUtilsProvider.supportsNetwork` is optional; the resolver already matches a provider by `networkType`, so implement it only to claim extra network types. The built-in Bitcoin, Fuel, Solana, TON, Tron and Stellar address providers no longer have it. The new `AddressNetwork` type names the `{ name, type }` network shape the address helpers take.

**Breaking:** `useWallet` from `@layerswap/wallet-core` drops its `options` argument (`UseWalletOptions`, `getNetworkId`), and `WalletListAdapters` in `@layerswap/ui-kit/internal` drops `getNetworkId`; networks are always matched by `name`. `@layerswap/wallet-core` adds `WalletProviderEntry`, `providersForChains`, `networkNamesOfType` and `createNetworkNamesGate`.

**New:** `useIsomorphicLayoutEffect` is exported from `@layerswap/utils/react`. In `@layerswap/wallet-core`, `WalletProvidersRoot` accepts a function as `children` (it receives the resolved providers), and `useWallet().getProvider` takes any `{ name }` network.
