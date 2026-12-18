---
"@layerswap/widget-types": major
"@layerswap/widget": major
"@layerswap/utils": minor
"@layerswap/wallet-bitcoin": patch
"@layerswap/wallet-evm": patch
"@layerswap/wallet-fuel": patch
"@layerswap/wallet-starknet": patch
"@layerswap/wallet-stellar": patch
"@layerswap/wallet-svm": patch
"@layerswap/wallet-ton": patch
"@layerswap/wallet-tron": patch
---

**Breaking:** amounts are now `bigint` base units, so nothing is lost to floating-point rounding. Custom balance, gas and transfer providers must be updated:

- `TokenBalance.amount`, and `gas`, `maxFee`, `requiredFee` and `reserve` on `GasWithToken`, are `bigint`.
- `amount` in `GasProps`, `TransferProps` and `WalletWithdrawal.prepareTransfer` is `bigint`.
- Use `amount` in place of `amountInBaseUnits` on `GasProps` and `TransferProps`.
- `WithdrawalAction.amount` was removed. The `bigint` argument to `prepareTransfer` comes from the current action’s `amount_in_base_units`. Transfers require this field, including explicit zero values.
- `flatFee` and `minAmount` of an extended route mapping are decimal strings.
- `swap.requested_amount` in `onSwapCreate` can be a decimal string or a number. Use it for display and analytics. Quote amounts remain numbers.
- `SwapFormValues.amountPresetBalance` is now an optional `bigint` in base units.
- `onFormChange` omits the internal `amountPresetBalance` and `amountPresetGas` fields so the payload stays JSON-serializable.

`@layerswap/utils` adds `tryParseUnits`, `formatDecimalAmount`, `displayUnits`, `divideDecimals`, `mulDivUp`, `minBigInt` and `maxBigInt`. Pass `'exact'` as the third argument to `parseUnits` or `tryParseUnits` to reject fractions of a base unit. For SDKs that require a number, `toSafeNumber` rejects negative amounts and values above `Number.MAX_SAFE_INTEGER`. `parseUnits` and `formatUnits` now reject invalid token decimals, and `truncateDecimals` no longer drops a unit from values such as 4.35.

Keep the exact amount after a swap is created, so sending a full balance no longer shows a false insufficient balance warning.
