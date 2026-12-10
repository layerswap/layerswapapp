# @layerswap/wallet-svm

Connect Solana wallets to the widget for balance reads, fee estimation and transaction signing. Supply WalletConnect project metadata to enable your app's Solana WalletConnect sessions.

## Add Solana to the widget

In an app using [@layerswap/widget](../../../widget/core/README.md), install the adapter.

```sh
pnpm add @layerswap/wallet-svm
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import { createSVMProvider } from '@layerswap/wallet-svm';
import '@layerswap/widget/index.css';

const walletProviders = [createSVMProvider({
  walletConnectConfigs: {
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

Use the provider ID `solana` when filtering wallets in a CDN embed. The direct factory takes `walletConnectConfigs`, and the lazy `createSVMDescriptor` takes the metadata object itself.

## Transaction versions

For Agave 4.2 compatibility, transaction lookups accept legacy, v0 and v1 responses with `maxSupportedTransactionVersion: 1`. Supply legacy transaction call data for transfer construction and signing.

For a host that loads multiple chains on demand, use `createSVMDescriptor` from [@layerswap/wallets](../../all/README.md).
