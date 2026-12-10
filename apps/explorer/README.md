# Layerswap Explorer

From the repository root, run `pnpm install`, `pnpm build:packages`, and
`pnpm dev:explorer`.

The explorer uses `https://api.layerswap.io` and defaults to mainnet. For
testnets, set `NEXT_PUBLIC_API_KEY` in `apps/explorer/.env.local` using the
[testnet setup](../../README.md#run-against-testnets), then restart the server.
