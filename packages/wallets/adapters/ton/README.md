# @layerswap/wallet-ton

Connect TON wallets through TonConnect, query balances, estimate fees and send transfers. Supply your app's public TonConnect manifest URL and a TON API key.

## Add TON to the widget

In an app using [@layerswap/widget](../../../widget/core/README.md), install the adapter.

```sh
pnpm add @layerswap/wallet-ton
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import { createTONProvider } from '@layerswap/wallet-ton';
import '@layerswap/widget/index.css';

const walletProviders = [createTONProvider({
  tonConfigs: {
    manifestUrl: 'https://example.com/tonconnect-manifest.json',
    tonApiKey: 'YOUR_TON_API_KEY',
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

The two fields above make up `TonClientConfig`. The direct factory accepts it under `tonConfigs`. With `getDefaultProviders`, pass the same object under `ton` to include the TON adapter. The adapter restores an existing TonConnect session when it initializes in the browser.

For a host that loads multiple chains on demand, use `createTONDescriptor` from [@layerswap/wallets](../../all/README.md).
