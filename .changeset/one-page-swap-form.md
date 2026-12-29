---
"@layerswap/widget": minor
"@layerswap/widget-types": patch
---

The Swap page is now one form without tabs. A picker in the Send card switches between a wallet, a manual transfer and an exchange, and the pair and recipient carry over between the two. Manual transfers accept a pasted recipient, can be limited to the networks an exchange supports, and no longer need an amount: a calculator shows what a transfer would deliver. Unfunded manual swaps show the same screen on their swap page.

`defaultTab`, `fromExchange` and `depositMethod` links keep working and open the matching view. `theme.header.hideTabs` is deprecated; it now only hides the partner logo in the wide layout.
