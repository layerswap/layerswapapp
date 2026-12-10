# @layerswap/wallet-fuel

Connect Fuel Wallet, Fuelet and Bako Safe to the Layerswap widget. The provider sets up the Fuel SDK, syncs wallet state, reads balances, estimates fees and handles Fuel transfers.

## Add Fuel to the widget

In an app using [@layerswap/widget](../../../widget/core/README.md), install the adapter and its chain-specific peers.

```sh
pnpm add @layerswap/wallet-fuel wagmi@2.14.11 @wagmi/core@2.16.4 viem@^2.31.0
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import { createFuelProvider } from '@layerswap/wallet-fuel';
import '@layerswap/widget/index.css';

const walletProviders = [createFuelProvider()];

export function SwapPage() {
  return (
    <LayerswapProvider walletProviders={walletProviders}>
      <Swap />
    </LayerswapProvider>
  );
}
```

The widget initializes the Fuel SDK in the browser. To integrate with its existing instance, check `hasFuelInstance()` before calling `getFuelInstance()`. The factory accepts a `FuelProviderConfig` if you need to replace the default connection, balance, gas or transfer implementation.

For a host that loads multiple chains on demand, use `createFuelDescriptor` from [@layerswap/wallets](../../all/README.md).
