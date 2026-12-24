# @layerswap/utils

Address validation, token amount formatting and common helpers shared by the Layerswap widget, wallet adapters and explorer. Install with `pnpm add @layerswap/utils`. React is an optional peer for the hooks entry point.

## Work with token amounts

```ts
import { formatUnits, parseUnits } from '@layerswap/utils';

const baseUnits = parseUnits('12.34', 6); // 12340000n
const display = formatUnits(baseUnits, 6); // '12.34'
```

Use the token's decimal count and pass user-entered amounts as strings to preserve precision. `parseUnits` truncates fractional digits beyond that count.

## Validate a destination address

Pass the intended network to the shared resolver. Several chains accept the same address shape, so the network family determines which validator runs.

```ts
import { addressUtilsResolver } from '@layerswap/utils';

export function acceptsBaseAddress(address: string) {
  return addressUtilsResolver.isValidAddress({
    network: { name: 'BASE_MAINNET', type: 'evm' },
    address,
  });
}
```

## Choose an entry point

| Import | Use it for |
| --- | --- |
| `@layerswap/utils` | Chain-aware address validation and formatting, `AddressUtilsResolver`, token units, explorer URLs and RPC helpers. |
| `@layerswap/utils/common` | Small helpers such as `parseUnits`, `formatUsd` and `bytesToHex`. This entry avoids loading chain address providers. |
| `@layerswap/utils/known-ids` | Default export `KnownInternalNames` with network, token and exchange identifiers. |
| `@layerswap/utils/react` | `useCopyClipboard`, `useWindowDimensions` and `useIsomorphicLayoutEffect` in a React client component. |

For custom chains, implement `AddressUtilsProvider` and expose it through your wallet descriptor so the host can validate addresses before it loads the chain SDK. See [host network types](../wallets/core/README.md#host-network-types).
