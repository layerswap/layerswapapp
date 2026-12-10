# @layerswap/wallet-starknet

Connect Starknet wallets through StarknetKit. The provider supplies token and NFT balances, fee estimation and transfer execution. Available connectors depend on the browser and include Braavos, Ready, the web wallet and Cartridge Controller.

## Add Starknet to the widget

In an app using [@layerswap/widget](../../../widget/core/README.md), install the adapter.

```sh
pnpm add @layerswap/wallet-starknet
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import { createStarknetProvider } from '@layerswap/wallet-starknet';
import '@layerswap/widget/index.css';

const walletProviders = [createStarknetProvider()];

export function SwapPage() {
  return (
    <LayerswapProvider walletProviders={walletProviders}>
      <Swap />
    </LayerswapProvider>
  );
}
```

## RPC compatibility

Balance queries, NFT queries, fee estimation and connected accounts use Starknet.js 10 through the `starknet-rpc` alias. Supply an RPC v0.10 or v0.9 endpoint in the network's `node_url` or `getRpcUrls`. The provider detects the version. Starknet React, StarknetKit and Paradex use the shared Starknet.js 8 dependency.

To supply your own NFT implementation, pass `nftProviders` in the factory's `StarknetProviderConfig`.

For a host that loads multiple chains on demand, use `createStarknetDescriptor` from [@layerswap/wallets](../../all/README.md).
