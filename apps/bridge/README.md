# Layerswap Bridge

## Run locally

From the repository root, run `pnpm install`, `pnpm build:packages`, and `pnpm dev`.

The bridge uses `https://api.layerswap.io` and defaults to mainnet. For
testnets, set `NEXT_PUBLIC_API_KEY` in `apps/bridge/.env.local` using the
[testnet setup](../../README.md#run-against-testnets).

### Routes

Pages and API routes use the normal `.tsx`, `.ts`, `.jsx`, or `.js` extensions.

Use a `.dev.mjs` entry for non-production tools, re-exporting the TypeScript component from its feature folder. The [Page 2 timeline](features/timeline/README.md) uses `pages/timeline.dev.mjs` to serve `/timeline` locally under `next dev` and on Vercel when `VERCEL_ENV` is `preview` or `development`, including optimized `next build` deployments. The public `pageExtensions` setting excludes the entry and its fixtures for `VERCEL_ENV=production` and for ordinary local production builds. Existing page filenames stay unchanged.

Pages can choose their wrapper with Next.js's `getLayout` convention. The default layout supplies the app's providers and analytics; the timeline returns its page directly so those providers never mount.

### Axiom browser telemetry

Set these server-side environment variables before starting the dev server or
building a deployment. Use an ingest-only token for the dataset.

```dotenv
AXIOM_INGESTION_ENABLED=true
AXIOM_TOKEN=your-ingest-only-token
AXIOM_DATASET=layerswap-frontend
AXIOM_EDGE=https://us-east-1.aws.edge.axiom.co
```

`AXIOM_EDGE` defaults to the US endpoint. Use
`https://eu-central-1.aws.edge.axiom.co` for an EU dataset. Browser events,
exceptions, and Web Vitals are batched through the same-origin `/api/axiom`
route. Successful ingestion returns HTTP 204.

Credentials alone leave browser ingestion disabled. Deployments that already
set `NEXT_PUBLIC_TELEMETRY_PROVIDER=axiom` retain their opt-in. Set
`AXIOM_INGESTION_ENABLED=false` to disable the route explicitly.

The route accepts public browser diagnostics. Treat its event fields as
untrusted in dashboards and alerts. Each server instance limits forwarding to
1,200 batches, 12,000 records, and 24 MiB per minute. Each source IPv4 address
or IPv6 /64 can use up to 120 batches, 2,000 records, and 6 MiB of that budget.
Vercel supplies the source address on hosted deployments. Self-hosted deployments
use the socket peer. A proxy that hides client addresses makes its traffic
share one source budget. [Vercel reverse proxy guidance](https://vercel.com/docs/security/reverse-proxy)

On HTTP 429, the browser honors `Retry-After` and retries a batch up to twice.
It buffers up to 48 KiB during backoff and retains batches for waits of up to
two minutes.

### Local browser logs

During `pnpm dev` with Axiom browser ingestion disabled or unconfigured,
browser events, errors, console output, and Web Vitals are written to a
gitignored JSON Lines file.

```sh
tail -f apps/bridge/.next/local-logs/browser.jsonl
```

Each line includes the signal type, payload, session metadata, and receipt
timestamp. The local collector appends across restarts. The preview
`/timeline` does not emit telemetry.
