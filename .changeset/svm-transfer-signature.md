---
"@layerswap/wallet-svm": patch
---

Return the sent signature from Solana transfers instead of re-reading it from a transaction lookup. A transfer that landed no longer reports "No transaction signature returned", and a confirmation that times out checks transaction history before failing. Transfers are now simulated on the network's RPC before the wallet is asked to sign, so one that would fail stops with its real reason (insufficient funds or the program error) instead of the wallet's generic simulation warning.
