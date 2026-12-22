---
"@layerswap/wallet-svm": patch
---

Return the sent signature from Solana transfers instead of re-reading it from a transaction lookup. A transfer that landed no longer reports "No transaction signature returned", and a confirmation that times out checks transaction history before failing.
