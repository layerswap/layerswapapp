# @layerswap/wallet-paradex

Connect EVM-backed and Starknet-backed Paradex accounts and execute Paradex withdrawals. The adapter obtains the user's underlying wallet from the shared provider registry.

## Add Paradex to the widget

In a [widget host](../../../widget/core/README.md), install the adapter and both wallet providers it reads. Follow the [EVM setup](../evm/README.md) for the compatible wagmi and viem peers.

```sh
pnpm add @layerswap/wallet-paradex @layerswap/wallet-evm @layerswap/wallet-starknet
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import { createEVMProvider } from '@layerswap/wallet-evm';
import { createParadexProvider } from '@layerswap/wallet-paradex';
import { createStarknetProvider } from '@layerswap/wallet-starknet';
import '@layerswap/widget/index.css';

const walletProviders = [
  createEVMProvider(),
  createStarknetProvider(),
  createParadexProvider(),
];

export function SwapPage() {
  return (
    <LayerswapProvider walletProviders={walletProviders}>
      <Swap />
    </LayerswapProvider>
  );
}
```

The connection subscribes to the EVM and Starknet providers in that registry, so account changes propagate to Paradex. For lazy loading use `createParadexDescriptor()` from [@layerswap/wallets](../../all/README.md). Its default provider set includes all three.
