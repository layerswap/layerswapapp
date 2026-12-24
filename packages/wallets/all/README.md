# @layerswap/wallets

Configure wallet connections for multiple chains with one provider list. Pass that list to the [swap widget](../../widget/core/README.md) or the [standalone wallet picker](../../ui-kit/README.md). EVM loads eagerly. The other chains use lazy descriptors so their SDKs can load after page load, when restoring a session, or when the user interacts with a wallet.

## Add wallets to a React widget

In a React app using `@layerswap/widget`, install the aggregator and the peer versions used by this checkout.

```sh
pnpm add @layerswap/wallets @layerswap/wallet-core zustand@4 wagmi@2.14.11 @wagmi/core@2.16.4 @wagmi/connectors@5.7.7 viem@^2.31.0 @tanstack/react-query@5.90.11 @bigmi/client@^0.10.1 @bigmi/core@^0.9.0
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import { getDefaultProviders } from '@layerswap/wallets';
import '@layerswap/widget/index.css';

const walletProviders = getDefaultProviders({
  walletConnect: {
    projectId: 'YOUR_WALLETCONNECT_PROJECT_ID',
    name: 'My app',
    description: 'Connect a wallet to My app',
    url: 'https://example.com',
    icons: ['https://example.com/icon.png'],
  },
});

export function SwapPage() {
  return (
    <LayerswapProvider walletProviders={walletProviders}>
      <Swap />
    </LayerswapProvider>
  );
}
```

`getDefaultProviders()` includes EVM, Starknet, Fuel, Paradex, Bitcoin, Solana, Tron and Stellar. Add `ton` with a TON API key and manifest URL to enable TON. Add `immutablePassport` with your Passport application settings to enable Immutable Passport.

## Choose individual providers

Build your own `walletProviders` array when the host only supports a few chains. The corresponding adapter guides cover wallet support, options and direct imports. When assembling your own descriptors, call `registerDefaultWalletConnectChains()` to populate the WalletConnect registry up front, as the default factory does.

| Network | Factory exported by this package |
| --- | --- |
| [EVM](../adapters/evm/README.md) | `createEVMProvider()` |
| [Bitcoin](../adapters/bitcoin/README.md) | `createBitcoinDescriptor()` |
| [Fuel](../adapters/fuel/README.md) | `createFuelDescriptor()` |
| [Immutable Passport](../adapters/imtblPassport/README.md) | `createImmutablePassportDescriptor(passportConfig)` |
| [Paradex](../adapters/paradex/README.md) | `createParadexDescriptor()` |
| [Solana](../adapters/svm/README.md) | `createSVMDescriptor(walletConnect)` |
| [Starknet](../adapters/starknet/README.md) | `createStarknetDescriptor()` |
| [Stellar](../adapters/stellar/README.md) | `createStellarDescriptor(walletConnect)` |
| [TON](../adapters/ton/README.md) | `createTONDescriptor(tonConfig)` |
| [Tron](../adapters/tron/README.md) | `createTronDescriptor()` |

For the Passport OAuth redirect page, import `imtblPassportLoginCallback` from `@layerswap/wallets/eager/imtbl-passport`. That subpath also exports `createImmutablePassportProvider` for hosts that need the eager factory.
