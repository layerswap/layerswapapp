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

## Axiom browser telemetry

Set these server-side variables in `apps/explorer/.env.local` or the explorer
deployment environment, then restart or rebuild the app:

```dotenv
AXIOM_TOKEN=your-ingest-only-token
AXIOM_DATASET=layerswap-explorer
AXIOM_EDGE=https://us-east-1.aws.edge.axiom.co
```

`AXIOM_EDGE` defaults to the US endpoint. Use
`https://eu-central-1.aws.edge.axiom.co` for an EU dataset. Telemetry is enabled
when both the token and dataset are configured; no browser token or provider
setting is required.

Explorer uses the current bridge's browser error capture, batching, credential
redaction, session IDs, and release/deployment metadata. It reports console
errors, uncaught errors, unhandled promise rejections, and Web Vitals. Batches
use `/api/axiom`, prefixed with `NEXT_PUBLIC_APP_BASE_PATH` when configured.
Successful ingestion returns **204**. Keep `AXIOM_TOKEN` server-side.

Explorer does not write local browser log files or emit wallet, swap, page-view,
or engagement events. It uses no Faro SDK, sampling settings, or automatic
request tracing.
