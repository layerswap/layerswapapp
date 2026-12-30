---
"@layerswap/widget": minor
---

The swap widget is now one form: the Swap, Deposit from CEX and Easy deposit tabs are gone. Choosing "Transfer Manually" opens the deposit widget's address step, with its source picker, QR code and fee details. The amount is optional for manual transfers.

Exchanges are now in the "Send from" picker, as an "Exchanges" row and in search. Picking one selects a manual transfer on a network that exchange can withdraw on, and the exchange is still sent with the swap.

`defaultTab: 'cex' | 'deposit'` now opens the form with a manual transfer selected. An exchange in `from` or `fromExchange` does the same and keeps that exchange selected.
