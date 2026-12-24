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

## Axiom telemetry

Browser telemetry uses the private `@layerswap/telemetry` workspace package.
Build workspace dependencies before starting the app. Set `AXIOM_TOKEN` and
`AXIOM_DATASET` in this app's deployment environment before starting or building.
`AXIOM_EDGE` optionally selects the US or EU endpoint. See the
[shared telemetry setup](../../packages/telemetry/README.md).

The production dataset is `layerswap-explorer-prod`. This app records browser errors, Web Vitals, page
views, active time, API requests with their outcome and duration, and submitted
searches. It records the type of a search, never the value. URLs in error text are
reduced to their route template.

The dashboard's search panels count the first observed outcome of each unique search
per page load. Retries do not count, and neither does repeating a search (A, B, then A)
without reloading; "Submitted searches" counts every submission.
