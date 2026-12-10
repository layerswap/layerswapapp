# @layerswap/wallet-tron

Connect Tron wallets to read balances, estimate fees and send transfers from the widget. The adapter loads connectors in the browser, including TronLink, MetaMask, OKX, BitKeep, Bybit, GateWallet and Trust Wallet.

## Add Tron to the widget

In an app using [@layerswap/widget](../../../widget/core/README.md), install the adapter.

```sh
pnpm add @layerswap/wallet-tron
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import { createTronProvider } from '@layerswap/wallet-tron';
import '@layerswap/widget/index.css';

const walletProviders = [createTronProvider()];

export function SwapPage() {
  return (
    <LayerswapProvider walletProviders={walletProviders}>
      <Swap />
    </LayerswapProvider>
  );
}
```

The default connector setup needs no options. To replace a service, pass `customConnection`, `balanceProviders`, `gasProviders` or `transferProviders` in `TronProviderConfig`. The adapter also exports `useTronStore` and `createTronConnection` for a host that consumes the connection directly.

For a host that loads multiple chains on demand, use `createTronDescriptor` from [@layerswap/wallets](../../all/README.md).
