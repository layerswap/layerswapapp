# @layerswap/wallet-core

Headless wallet connection logic for Layerswap hosts and chain adapters. It manages provider lifecycles, subscribes to connection stores, and exposes wallet discovery, icons and error classification. For a ready-made connect modal, use [@layerswap/ui-kit](../../ui-kit/README.md).

## Read wallets in your own UI

In a React 18 or 19 app, install the registry and its Zustand peer. The example also imports the shared network type.

```sh
pnpm add @layerswap/wallet-core @layerswap/widget-types zustand@4
```

Pass the networks and wallet providers your app supports to `WalletProvidersRoot`. A child can subscribe to wallet state with `useWallet`.

```tsx
'use client';

import { useWallet, WalletProvidersRoot } from '@layerswap/wallet-core';
import type { WalletProviderEntry } from '@layerswap/wallet-core/types';
import type { LayerswapNetwork } from '@layerswap/widget-types';

function WalletCount({ networks }: { networks: LayerswapNetwork[] }) {
  const { wallets } = useWallet(networks);
  return <span>{wallets.length} connected</span>;
}

export function WalletStatus({ networks, providers }: {
  networks: LayerswapNetwork[];
  providers: WalletProviderEntry[];
}) {
  return (
    <WalletProvidersRoot networks={networks} walletProviders={providers}>
      <WalletCount networks={networks} />
    </WalletProvidersRoot>
  );
}
```

The root initializes eager providers, resolves lazy descriptors and applies provider wrappers. See [@layerswap/wallets](../all/README.md) for the built-in adapters.

## Adapter entry points

| Import | Use it for |
| --- | --- |
| `@layerswap/wallet-core` | Registry, connection snapshots, React hooks, WalletConnect registry connectors and deep links, EIP-6963 discovery, icon resolution. |
| `@layerswap/wallet-core/types` | Adapter contracts including `WalletProvider`, `WalletProviderDescriptor`, `WalletConnectionStore` and `WalletConnectionService`. |
| `@layerswap/wallet-core/errors` | Create and classify wallet errors consistently across chains. |
| `@layerswap/wallet-core/chunkLoadRecovery` | Retry a failed SDK chunk import or retry provider initialization when the connect modal opens. |

## Host network types

Pass `LayerswapNetwork` objects from `@layerswap/widget-types`. Map host network fields once at the integration boundary. Use `type` to identify the family, such as `NetworkType.EVM` or `NetworkType.Solana`, and `name` for the host's network identifier. Layerswap's own `Network` extends the same model.

For a custom family, set `supportedNetworkTypes` on the descriptor and supply a lightweight `addressProvider` there. Implement `AddressUtilsProvider` from [@layerswap/utils](../../utils/README.md) so validation works before the chain SDK loads. Registration keeps the first provider with each `providerName`. An unknown family needs a registered provider for its addresses to validate.

## Wallet errors

Use `walletActionError(name, { message, cause, reasonCode })` for transfer failures and `userRejectedError({ cause })` for a user's decline. The name controls the widget's UI message. An explicit reason code takes precedence for host callbacks and telemetry.

Use `isUserRejection(error)` or `normalizeWalletErrorCode(error)` to classify a provider failure. The classifier follows nested causes and provider wrappers, preferring definitive codes and names, then descriptive messages, then generic RPC errors. For diagnostics, `walletErrorCode` reads a raw code on one error and `walletErrorCodeFromChain` returns the outermost available code in the chain.

Capture new provider error shapes in the [classification fixtures](tests/wallet-error-fixtures.mjs). The [adapter guard](tests/adapter-sentinel-guard.test.mjs) checks that adapters use the shared rejection helper.
