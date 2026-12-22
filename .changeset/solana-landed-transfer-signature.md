---
"@layerswap/wallet-svm": patch
---

Report a Solana transfer as sent when it lands after its blockhash expires or when the status poll sees it finalized, and return the signed transaction's signature instead of reading it back from the RPC. An unconfirmed expired transfer now reports that it expired instead of "No transaction signature returned".
