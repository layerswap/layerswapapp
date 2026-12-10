# @layerswap/widget-types

Shared TypeScript contracts for widget hosts, wallet adapters and the Layerswap API models they exchange. The package also exports runtime values such as `NetworkType`, `SwapStatus` and the list of built-in deposit methods. It can be used in a project without React.

## Share configuration across hosts

Install with `pnpm add @layerswap/widget-types` when your integration imports these contracts directly. Both CDN loaders also re-export the types needed for their own mount APIs.

```ts
import type { DepositWidgetProps } from '@layerswap/widget-types';

export function baseDeposit(recipientAddress: string): DepositWidgetProps {
  return {
    config: { version: 'mainnet' },
    destination: { network: 'BASE_MAINNET', tokens: ['USDC'] },
    destinationAddress: recipientAddress,
    methods: ['wallet', 'deposit_address'],
  };
}
```

Pass the result to the [JavaScript loader](../js/README.md) or spread it onto the [React deposit widget](../react/README.md#deposit-widget).

## Where to look

| When you need to… | Start with |
| --- | --- |
| Configure a swap form and receive events | `WidgetProps`, `WidgetConfig`, `WidgetCallbacks` |
| Identify a wallet provider or supply its settings | `DefaultWalletProviderId`, `DEFAULT_WALLET_PROVIDER_IDS`, `WalletDefaults` |
| Describe a chain and its assets | `LayerswapNetwork`, `LayerswapToken`, `NetworkType` |
| Implement a chain service | `BalanceProvider`, `GasProvider`, `TransferProvider` |
| Work with swap status and progress | `SwapStatus`, `SwapLifecycleEvent`, `WidgetTelemetryEvent` |

The [public entry point](src/index.ts) lists the full set of exports. Wallet connection stores and adapter registration live in [@layerswap/wallet-core](../../wallets/core/README.md).
