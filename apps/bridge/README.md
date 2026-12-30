# Layerswap bridge

The Next.js Pages Router app that serves the Layerswap transfer interface. It fetches settings on the server and configures the bundled widget for the selected partner and network environment.

## Run locally

Install dependencies, build the workspace packages, and start the app from the
repository root with `pnpm dev`. Open the URL printed by Next.js.
[Repository setup](../../README.md#local-development)

The bridge uses `https://api.layerswap.io` and defaults to mainnet. For
testnets, set `NEXT_PUBLIC_API_KEY` in `apps/bridge/.env.local` and restart the
dev server. [Testnet setup](../../README.md#run-against-testnets)

## Languages

The bridge menu lets users switch between English and Russian without restarting a transfer. Cached pages render in English. After hydration, the bridge reads `layerswap:locale` from local storage. If no valid selection is saved, a Russian browser locale such as `ru-RU` selects Russian. Other locales fall back to English.

Use `useTranslation()` from `@layerswap/ui-kit/localization` for new interface copy. Pass the English message to `t` and add its translation to [the Russian catalog](lib/i18n/ru.ts). Use named placeholders for dynamic values, as in `t("Amount in {asset}", { asset })`. Keep network identifiers, wallet names, API codes and analytics events unchanged. Run `pnpm --filter @layerswap/bridge test` to check translations and persistence.

## Routes

Pages and API routes use the normal `.tsx`, `.ts`, `.jsx`, or `.js` extensions.

Use a `.dev.mjs` entry for non-production tools, re-exporting the TypeScript component from its feature folder. The [Page 2 timeline](features/timeline/README.md) uses `pages/timeline.dev.mjs` to serve `/timeline` locally under `next dev` and on Vercel when `VERCEL_ENV` is `preview` or `development`, including optimized `next build` deployments. The public `pageExtensions` setting excludes the entry and its fixtures for `VERCEL_ENV=production` and for ordinary local production builds. Existing page filenames stay unchanged.

Pages can choose their wrapper with Next.js's `getLayout` convention. The default layout supplies the app's providers and analytics; the timeline returns its page directly so those providers never mount.

## Axiom browser telemetry

The shared implementation lives in the private
[`@layerswap/telemetry` package](../../packages/telemetry/README.md).
Swap and wallet tracking remain in bridge.

Set these server-side environment variables before starting the dev server or
building a deployment. Use an ingest-only token for the dataset.

```dotenv
AXIOM_TOKEN=your-ingest-only-token
AXIOM_DATASET=layerswap-frontend
AXIOM_EDGE=https://us-east-1.aws.edge.axiom.co
```

`AXIOM_EDGE` defaults to the US endpoint. Use
`https://eu-central-1.aws.edge.axiom.co` for an EU dataset. Browser events,
exceptions, and Web Vitals are batched through the same-origin `/api/axiom`
route. Successful ingestion returns HTTP 204.

## Local browser logs

During `pnpm dev` without Axiom credentials, browser events, errors, console
output, and Web Vitals are written to a gitignored JSON Lines file.

```sh
tail -f apps/bridge/.next/local-logs/browser.jsonl
```

Each line includes the signal type, payload, session metadata, and receipt
timestamp. The local collector appends across restarts. The preview
`/timeline` does not emit telemetry.
