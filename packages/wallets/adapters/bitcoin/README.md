# @layerswap/wallet-bitcoin

Connect Bitcoin wallets through Bigmi, read BTC balances, estimate fees and request wallet transfers. The adapter includes Xverse, UniSat and Leather connectors.

The adapter counts BTC toward the balance and uses it for fee estimates and transfers once the incoming transaction has at least one confirmation.

## Add Bitcoin to the widget

In an app using [@layerswap/widget](../../../widget/core/README.md), install the adapter and its chain-specific peers.

```sh
pnpm add @layerswap/wallet-bitcoin @bigmi/client@^0.10.1 @bigmi/core@^0.9.0
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import { createBitcoinProvider } from '@layerswap/wallet-bitcoin';
import '@layerswap/widget/index.css';

const walletProviders = [createBitcoinProvider()];

export function SwapPage() {
  return (
    <LayerswapProvider walletProviders={walletProviders}>
      <Swap />
    </LayerswapProvider>
  );
}
```

The adapter initializes Bigmi when the widget supplies its networks. For testnet, use the widget's `testnet` version and a Bitcoin testnet network with an RPC URL. If you access the shared Bigmi config yourself, call `hasBitcoinConfig()` before `getBitcoinConfig()`.

For a host that loads multiple chains on demand, use `createBitcoinDescriptor` from [@layerswap/wallets](../../all/README.md).
