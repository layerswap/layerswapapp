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
- `GasProps` and `TransferProps` add an optional `depositAmount`, the deposit action's decimal `amount` as the API sent it.
- `WithdrawalAction.amount` was removed. Read `amount_in_base_units` instead. The `bigint` argument to `prepareTransfer` is the reviewed amount in base units.
- `flatFee` and `minAmount` of an extended route mapping are decimal strings.
- `swap.requested_amount` in `onSwapCreate` can be a decimal string or a number. Use it for display and analytics. Quote amounts remain numbers.
- `SwapFormValues.amountPresetBalance` is now an optional `bigint` in base units.
- `onFormChange` omits the internal `amountPresetBalance` and `amountPresetGas` fields so the payload stays JSON-serializable.

`@layerswap/utils` adds `tryParseUnits`, `formatDecimalAmount`, `displayUnits`, `divideDecimals`, `mulDivUp`, `minBigInt` and `maxBigInt`. Pass `'exact'` as the third argument to `parseUnits` or `tryParseUnits` to reject fractions of a base unit. `parseUnits` and `formatUnits` now reject invalid token decimals.

Keep the exact amount after a swap is created, so sending a full balance no longer shows a false insufficient balance warning.
