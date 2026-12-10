# Layerswap Explorer

Next.js app for browsing recent swaps, looking up swaps and viewing network and asset analytics. It reads from the Layerswap v2 API.

## Run locally

From the repository root, install dependencies, build the explorer’s workspace
dependencies, and start the app.

```sh
pnpm install
pnpm --filter '@layerswap/explorer^...' build
pnpm dev:explorer
```

Open the URL printed by Next.js. Use the search box to look up a transfer, or visit `/analytics` for volume and asset breakdowns.

The explorer uses `https://api.layerswap.io` and defaults to mainnet. For
testnets, set `NEXT_PUBLIC_API_KEY` in `apps/explorer/.env.local` and restart the
dev server. [Testnet setup](../../README.md#run-against-testnets)
