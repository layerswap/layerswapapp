---
"@layerswap/widget": major
"@layerswap/widget-types": major
---

**Breaking:** `DEPOSIT_METHODS` is replaced by `BUILT_IN_DEPOSIT_METHODS` (`'wallet'`, `'deposit_address'`). `DepositMethodId` now accepts any extended route provider id (e.g. `'hyperliquid'`, `'polymarket'`), and the deposit method picker shows a card for every registered extended source, so new extended routes need no widget change. Leaving `methods` unset still shows every available method.
