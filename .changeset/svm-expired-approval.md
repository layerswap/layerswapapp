---
"@layerswap/wallet-svm": patch
"@layerswap/widget": patch
---

Handle Solana approvals that outlive their blockhash, which now lasts about 30 seconds on mainnet. The blockhash is fetched right before the wallet prompt, and a transfer approved after it expired is not sent: it reports `TransactionExpired`, so the widget refreshes the transfer and asks the wallet once more.
