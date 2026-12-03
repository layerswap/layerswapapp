---
"@layerswap/widget": patch
"@layerswap/wallet-core": patch
---

Remove layout shifts on slow connections: reserve the swap form's quote details row from first paint so the Swap button no longer drops when the quote arrives, size the mobile sticky-footer spacer before hydration, keep connect-wallet tiles in place when a wallet provider hydrates late, and match the campaigns and CEX amount loading states to their loaded size.
