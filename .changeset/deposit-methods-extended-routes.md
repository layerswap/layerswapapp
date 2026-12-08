---
"@layerswap/widget": major
"@layerswap/widget-types": major
---

**Breaking change.** Replace `DEPOSIT_METHODS` with `BUILT_IN_DEPOSIT_METHODS` (`'wallet'`, `'deposit_address'`). `DepositMethodId` also accepts extended route provider IDs such as `'hyperliquid'` and `'polymarket'`.

The deposit method picker shows cards for registered extended sources that are configured with a source token and allowed by `methods`. Omit `methods` to show all available methods.
