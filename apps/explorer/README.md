# Layerswap Explorer

Next.js app for browsing recent swaps, looking up swaps and viewing network and asset analytics. It reads from the Layerswap v2 API.

## Run locally

Set `NEXT_PUBLIC_API_VERSION=prod` in `apps/explorer/.env.local`, or use `sandbox` for testnets. From the repository root, run the following commands.

```sh
pnpm install
pnpm --filter @layerswap/explorer^... build
pnpm dev:explorer
```

Open the URL printed by Next.js. Use the search box to look up a transfer, or visit `/analytics` for volume and asset breakdowns.

The API client defaults to `https://api.layerswap.io`. Set `NEXT_PUBLIC_LS_API` to use a different base URL and `NEXT_PUBLIC_API_KEY` to send a key with requests. See the [API client](lib/apiClient.ts).
