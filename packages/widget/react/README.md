# @layerswap/widget-react

Embed a swap or deposit form in a React 18 or 19 app. The widget and its wallet SDKs load from the Layerswap CDN. Mount one form at a time.

```sh
pnpm add @layerswap/widget-react
```

## Swap widget

Use `LayerswapWidget` to let users choose where to send funds.

```tsx
import { LayerswapWidget } from '@layerswap/widget-react';

export function SwapPage() {
  return <LayerswapWidget fallback={<p>Loading widget…</p>} />;
}
```

## Deposit widget

Use `LayerswapDepositWidget` when your app chooses the destination. This example lets users fund a Base address with USDC. Pass the recipient's address on Base.

```tsx
import { LayerswapDepositWidget } from '@layerswap/widget-react';

export function DepositPage({ recipientAddress }: { recipientAddress: string }) {
  return (
    <LayerswapDepositWidget
      destination={{ network: 'BASE_MAINNET', tokens: ['USDC'] }}
      destinationAddress={recipientAddress}
    />
  );
}
```

## Common options

- Set `config={{ version: 'testnet' }}` to use testnets. Use `config.apiKey` for your Layerswap key.
- If your app uses wagmi, pass the same `wagmiConfig` you give `WagmiProvider` to share the connected EVM wallet.
- Use `callbacks.onSwapComplete` to handle a completed swap. Use `callbacks.onError` for errors reported by the widget and the top-level `onError` for loading or rendering failures.
- In the Next.js App Router, put callback functions in a Client Component with `'use client'`.

For all options, import `LayerswapWidgetProps` or `LayerswapDepositWidgetProps` from this package. See the [runnable React example](../../../examples/widget-react-host/README.md).

## Content Security Policy

If your app uses CSP, allow `https://cdn.layerswap.io` in `script-src` and `connect-src`. Also allow `https://layerswap.io` and your Layerswap API, wallet and RPC endpoints in `connect-src`. Widget styles require `'unsafe-inline'` in `style-src`.
