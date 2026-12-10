---
"@layerswap/widget": patch
---

Remember the real deposit fee for the same funding account and route so Adjust amount and retries cannot restore an unaffordable Max calculated from a plain-transfer estimate.

Before opening the wallet, preset confirmations check the created swap's deposit fee. If the amount must change, the draft updates with an explanation and requires another confirmation. Regular wallet transfers and provider withdrawals follow the same rule for every change. Each confirmation creates at most one swap; there are no automatic replacements or percentage/dollar thresholds.

The 2% fee buffer applies when an amount is chosen. A reviewed amount is kept while the balance still covers it beside the current fee cap and account reserve within route limits, so fee movement inside the buffer does not ask for another confirmation; a created swap's gas warning follows the same rule. When the real fee leaves no valid amount, its observation expires after one minute for every preset: an immediate retry creates no further swap, and the route recovers when fees fall. Manual amounts are never revised.

Creation callbacks and route history publish only swaps that pass confirmation. Creation telemetry covers preparation and fee verification, and reports an amount revision as blocked with reason code `amount_adjustment_required`. Request telemetry retains provisional API IDs for diagnosing unused swaps.

Bitcoin Max rechecks and keeps a funded amount when trying a larger amount crosses an input-count fee boundary, so a stable fee rate cannot trap the calculation in a repeated cycle.
