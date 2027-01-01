# @layerswap/widget

Bundle the Layerswap swap and deposit forms with your React application. Use this package when the host supplies wallet adapters or needs direct access to widget components. For a CDN-loaded React embed, see [@layerswap/widget-react](../react/README.md).

## Render a swap form

In a React app, install the widget and its Zustand peer. Import the stylesheet once from your app layout or client entry module.

```sh
pnpm add @layerswap/widget zustand@4
```

```tsx
'use client';

import { LayerswapProvider, Swap } from '@layerswap/widget';
import '@layerswap/widget/index.css';

export function SwapPage() {
  return (
    <LayerswapProvider config={{ version: 'testnet' }}>
      <Swap />
    </LayerswapProvider>
  );
}
```

The provider fetches network and token settings. To enable wallet connections, pass its `walletProviders` prop one or more adapter instances or lazy descriptors. The form starts with an empty provider list when you omit it. See the [wallet setup guide](../../wallets/all/README.md) for a multi-chain configuration. If your package manager installs peers manually, supply matching versions of `@layerswap/wallet-core`, `@layerswap/widget-types` and `@layerswap/utils` alongside your adapters.

## Fund a fixed destination

`Deposit` includes its own `LayerswapProvider`. Supply a recipient address and the tokens accepted on that network. Use `DepositComponent` when rendering inside a provider you already mounted. Keep one provider mounted per page.

```tsx
import { Deposit } from '@layerswap/widget/deposit';
import '@layerswap/widget/index.css';

export function DepositPage({ recipientAddress }: { recipientAddress: string }) {
  return (
    <Deposit
      config={{ version: 'mainnet' }}
      destination={{ network: 'BASE_MAINNET', tokens: ['USDC'] }}
      destinationAddress={recipientAddress}
      methods={['deposit_address']}
    />
  );
}
```

## Configure the host

- Pass `config.apiKey` for your integration and set `config.version` to `mainnet` or `testnet`. Use `config.theme` for colors and `config.initialValues` for form defaults.
- Pass `callbacks` alongside `config` to observe swaps, telemetry and errors.
- If the host already fetches settings, pass them as `config.settings` to skip the initial settings request.
- To offer optional funding in the bundled React widget, set `config={{ version: 'mainnet', usdcFundingProvider: 'bitpont' }}` on `LayerswapProvider`. Omit the provider to keep the default behavior. A wallet short of native USDC on Base, Arbitrum, Optimism or Unichain can review an ETH swap, while Ethereum remains bridge-only until its swap provider is verified. All listed EVM networks can review a USDC bridge from Solana except Unichain, which has no bridge fallback. The ETH swap appears only if the wallet has ETH left after accounting for the deposit fee and any required reserve. Allow for the separate swap’s gas as well. The links open Bitpont separately without sending a wallet address or amount. Fees may apply. Return and refresh the balance before continuing the Layerswap transfer.

See the [Next.js App Router example](../../../examples/nextjs-app-router/README.md) or the [Vite example](../../../examples/vite/README.md) for a full host application.
