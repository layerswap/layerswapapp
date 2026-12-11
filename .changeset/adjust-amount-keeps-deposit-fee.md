---
"@layerswap/widget": patch
---

Remember the real deposit fee for the same funding account and route so Adjust amount and retries cannot restore an unaffordable Max calculated from a plain-transfer estimate.

Before opening the wallet, preset confirmations check the created swap’s EVM deposit fee when the action can be priced. If the amount must change, the draft updates with an explanation and requires another confirmation. Regular wallet transfers and provider withdrawals follow the same rule for every change. Each confirmation creates at most one swap. Manual transfers keep the entered amount.

The 2% fee buffer applies when an amount is chosen. On EVM, a reviewed amount is kept while the balance still covers it beside the current fee cap and account reserve within route limits, so fee movement inside the buffer can proceed. The gas warning for a created swap uses the same fee cap and reserve. When the fee leaves no valid amount, immediate retries reuse that observation for one minute. After expiry the route can recover if fees fall. Closing the withdrawal view or starting a fresh attempt also gives an accepted fee observation a one-minute expiry. Fee checks belong to the submitted draft, so a delayed response cannot revise a subsequent transfer.

Creation callbacks and route history publish only swaps that pass confirmation. Creation telemetry covers preparation and fee verification, and reports an amount revision as blocked with reason code `amount_adjustment_required`. Request telemetry retains provisional API IDs for diagnosing unused swaps.

Bitcoin confirmations keep the fee buffer while estimating a placeholder memo. When a larger Max amount requires more inputs, the final estimate rechecks a previously funded amount within the four-read limit.
