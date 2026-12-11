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
- `amountInBaseUnits` and `maxFeeInBaseUnits` are removed; use `amount` and `maxFee`.
- `flatFee` and `minAmount` of an extended route mapping are decimal strings.

`@layerswap/utils` adds `tryParseUnits`, `displayUnits`, `mulDivUp`, `minBigInt` and `maxBigInt`. `parseUnits` and `formatUnits` now reject invalid token decimals instead of returning a wrong amount, and `truncateDecimals` no longer drops a unit from values such as 4.35.

Keep the selected Starknet account in sync with the wallet. Show the unbuffered Starknet fee estimate, reserve enough for the wallet's fee limit when filling STRK Max, and keep the reviewed amount while that reserve still fits. Keep the exact amount after a swap is created, so sending a full balance no longer shows a false insufficient balance warning.
