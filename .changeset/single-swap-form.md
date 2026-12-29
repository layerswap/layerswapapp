---
"@layerswap/widget": minor
---

The swap widget is now one form: the Swap, Deposit from CEX and Easy deposit tabs are gone. Choosing "Transfer Manually" opens the deposit widget's address step, with its source picker, QR code and fee details. The amount is optional for manual transfers.

`defaultTab: 'cex' | 'deposit'` and an exchange in `from` or `fromExchange` now open the form with a manual transfer selected.
