# @layerswap/wallet-evm

Connect Ethereum and EVM-compatible chains to the Layerswap widget through wagmi. The default provider handles wallet discovery, balance reads, fee estimation and transfers. The root entry also includes Hyperliquid and Polymarket extended routes.

## Add EVM wallets to the widget

In a React app using [@layerswap/widget](../../../widget/core/README.md), install the adapter with compatible wagmi and viem peers. This checkout uses these versions.

```sh
pnpm add @layerswap/wallet-evm wagmi@2.14.11 @wagmi/core@2.16.4 @wagmi/connectors@5.7.7 viem@^2.31.0 @tanstack/react-query@5.90.11
```

```tsx
'use client';

import { createEVMProvider } from '@layerswap/wallet-evm';
import { LayerswapProvider, Swap } from '@layerswap/widget';
import '@layerswap/widget/index.css';

const walletProviders = [createEVMProvider({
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

## Reuse your app's wagmi connection

If the host already mounts a `WagmiProvider`, pass the same config to the factory so the widget sees the connected account and uses the host's connectors.

```ts
import { createEVMProvider } from '@layerswap/wallet-evm';
import { config } from './wagmi';

export const walletProviders = [createEVMProvider({ wagmiConfig: config })];
```

The host owns connector selection and reconnection. Include the adapter's `createHiddenWalletConnectConnector` in that config if you also want individual registry wallets to appear in the picker.

The built-in MetaMask connector uses `@metamask/connect-evm`. When configuring your own MetaMask Connect client, set its supported RPC networks before creating it. A legacy mobile session may need to reconnect after migration. Let the SDK manage its session storage and check both a fresh connection and a reload.

## Entry points

- `@layerswap/wallet-evm` exports the extended provider, `getEvmChainsConfig` for building chains and transports, `getEvmConfig` for the active config, and `getEthersSigner` for a connected signer.
- `@layerswap/wallet-evm/base` exports the generic EVM factory for hosts that only need standard EVM routes.
- `@layerswap/wallet-evm/polymarket-protocol` exposes the shared Polymarket protocol helpers.

For fee estimation details, see the [gas provider guide](src/gasProviders/README.md).
