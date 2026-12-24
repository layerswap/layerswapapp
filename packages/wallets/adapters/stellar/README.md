# @layerswap/wallet-stellar

Connect Stellar Wallets Kit to the widget for account selection, balance reads, fee estimates and signing Stellar deposits. The provider prepares deposits with Horizon and Stellar RPC and validates the transaction envelope before requesting a signature.

## Add Stellar to the widget

In an app using [@layerswap/widget](../../../widget/core/README.md), install the adapter.

```sh
pnpm add @layerswap/wallet-stellar
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import { createStellarProvider } from '@layerswap/wallet-stellar';
import '@layerswap/widget/index.css';

const walletProviders = [createStellarProvider({
  walletConnect: {
    projectId: 'YOUR_WALLETCONNECT_PROJECT_ID',
    name: 'My app',
    description: 'Connect a wallet to My app',
    url: 'https://example.com',
    icons: ['https://example.com/icon.png'],
  },
})];

export function SwapPage() {
  return (
    <LayerswapProvider walletProviders={walletProviders}>
      <Swap />
    </LayerswapProvider>
  );
}
```

Call `createStellarProvider()` for the standard kit wallets, or supply `walletConnect` as above to add WalletConnect. For a testnet integration, include both Horizon and Stellar RPC endpoints in the network's `node_url` and `nodes` fields so the adapter can select a server matching the passphrase for each service. In a CDN widget's provider filter, use the ID `stellar`.

For a host that loads multiple chains on demand, use `createStellarDescriptor` from [@layerswap/wallets](../../all/README.md).
