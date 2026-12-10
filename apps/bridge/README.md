# Layerswap bridge

The Next.js Pages Router app that serves the Layerswap transfer interface. It fetches settings on the server and configures the bundled widget for the selected partner and network environment.

## Run locally

Follow the [repository setup](../../README.md#local-development) to create `apps/bridge/.env.local`, install dependencies, build the workspace libraries and start the app with `pnpm dev`. Open the URL printed by Next.js.

## Routes

Pages and API routes use the normal `.tsx`, `.ts`, `.jsx`, or `.js` extensions.

Use a `.dev.mjs` entry for non-production tools, re-exporting the TypeScript component from its feature folder. The [Page 2 timeline](features/timeline/README.md) uses `pages/timeline.dev.mjs` to serve `/timeline` locally under `next dev` and on Vercel when `VERCEL_ENV` is `preview` or `development`, including optimized `next build` deployments. The public `pageExtensions` setting excludes the entry and its fixtures for `VERCEL_ENV=production` and for ordinary local production builds. Existing page filenames stay unchanged.

Pages can choose their wrapper with Next.js's `getLayout` convention. The default layout supplies the app's providers and analytics; the timeline returns its page directly so those providers never mount.

## Local browser logs

Unless Axiom is selected below, `pnpm dev` automatically writes browser telemetry to `apps/bridge/.next/local-logs/browser.jsonl`
(relative to the repository root). No Faro configuration or access is needed;
an existing `NEXT_PUBLIC_FARO_COLLECTOR_URL` is ignored during development.

```sh
tail -f apps/bridge/.next/local-logs/browser.jsonl
```

Each JSON line contains a signal's `type`, `payload`, `meta` (including session,
wallet and swap context when available), and server `receivedAt`. Console output,
errors, widget events, performance signals and request traces use the existing
Faro instrumentation, with all sessions captured and local volume filters disabled.
Credentials still pass through the existing redaction. Batches flush about once
per second. The file is created on the first batch, appends across restarts, and
is gitignored. It lives under `.next` so log writes cannot trigger Fast Refresh;
clearing `.next` also clears the logs. Delete the file whenever you want a fresh log.
`/timeline` remains telemetry-free.
Next.js server/terminal output still goes to the terminal.

The local collector only accepts writes during `next dev`. Restart the dev server
and reload the browser after changing this setup.

## Axiom browser telemetry

Create an Axiom dataset and an API token with ingest-only access to it. Add the
following to `apps/bridge/.env` or `.env.local`, then restart `pnpm dev` and reload
the browser:

```dotenv
NEXT_PUBLIC_TELEMETRY_PROVIDER=axiom
AXIOM_TOKEN=your-ingest-only-token
AXIOM_DATASET=layerswap-frontend-dev
AXIOM_EDGE=https://us-east-1.aws.edge.axiom.co
# For an EU dataset: https://eu-central-1.aws.edge.axiom.co
```

Keep `AXIOM_TOKEN` server-side; never prefix it with `NEXT_PUBLIC_`.
Axiom mode sends browser telemetry to Axiom instead of the local log file or Faro
collector. Verify that POST requests to `/api/axiom` return **204** and events
appear in the dataset.

## Faro browser observability (production builds)

Set the collector URL and restart/rebuild the app to enable browser telemetry.

```yaml
NEXT_PUBLIC_FARO_COLLECTOR_URL: https://your-faro-collector.example/collect
NEXT_PUBLIC_FARO_SAMPLE_RATE: 1 # optional; defaults to all sessions
```

See the [Grafana guide](grafana/README.md) for configuration, dashboards,
lifecycle event fields, tracing and source maps.
