# Layerswap landing

The public marketing site and transfer guides live in `apps/landing` in the
Layerswap UI pnpm workspace. Imported from `layerswap/layerswap-landing` dev
commit `4993ee9dde5a9a378a52af4086b6d1468ef071d8` (see the source repository for history).

## Development

Use the workspace's Node.js 24 and pnpm 10.20.0. From the repository root:

```sh
pnpm install
pnpm --filter @layerswap/landing^... build
pnpm --filter @layerswap/landing dev --port 3002
```

The site is served at `http://localhost:3002/`. Set app-specific environment
variables in `apps/landing/.env.local` (copied from the standalone repo for this
checkout); deployment values belong to the landing hosting project. `NEXT_PUBLIC_*` values are public and baked into the build.
The settings API and the embedded widget use separate API key variables.
Copy the existing deployment values when moving hosting to this workspace.

Dependencies use the root catalog, install settings, and `pnpm-lock.yaml`.
The host keeps the shared React 19 catalog. Non-catalog application dependencies
are pinned to the standalone landing lockfile versions except Radix Select
and Next.js. Next.js and its ESLint configuration use the patched
15.5.29 release shared by the workspace's Next 15 apps.
Landing animations use CSS. Radix Select uses the existing workspace version
2.2.6: version 1.2.2 emits removed-ref API errors when opened with React 19.

ESLint 8.57.1 satisfies the TypeScript-ESLint peer range used by Next's lint
configuration. PostCSS follows the existing root override; other pre-existing
workspace resolutions are preserved.
The widget loader and Immutable Passport callback use local workspace packages.
The embedded widget still loads its runtime from the production CDN.

## Checks

```sh
pnpm --filter @layerswap/landing exec tsc --noEmit --incremental false
pnpm --filter @layerswap/landing lint
pnpm --filter @layerswap/landing... build
pnpm --filter @layerswap/landing start --port 3002
# In another terminal, with the server running:
SEO_BASE_URL=http://localhost:3002 pnpm --filter @layerswap/landing exec node scripts/check-seo.mjs
```

The SEO check requires a working settings API for the homepage. Run the existing
maintenance/recovery checks separately, with other landing processes stopped;
they start a development server against a local API fixture and use `.next`:

```sh
pnpm --filter @layerswap/landing exec node scripts/check-maintenance.mjs
```

See [network SEO](docs/network-seo.md) and [widget migration](docs/widget-upgrade.md)
for the original behavior and verification notes.

## Hosting

Use `apps/landing` as the Next.js project root, pnpm 10.20.0, and Node.js 24.
Enable access to files outside that root so workspace packages can be built and
traced. Configure the host to install with `pnpm install --frozen-lockfile` and
build with `pnpm --filter @layerswap/landing... build` from the workspace root.
Output tracing and Turbopack use the repository root.
Keep the existing domain routing to the separately hosted bridge (`/app`),
dashboard (`/dashboard`), and explorer (`/explorer`) in the hosting layer.
The landing redirects, transfer guides, static assets, and `/imtblRedirect` path
remain the same.

The unused business view, its exclusive components, and its persisted header
switch have been removed. The personal homepage, deposit demo, and transfer
guides remain separate routes.

## Axiom telemetry

Browser telemetry uses the private `@layerswap/telemetry` workspace package.
Build workspace dependencies before starting the app. Set `AXIOM_TOKEN` and
`AXIOM_DATASET` in this app's deployment environment before starting or building.
`AXIOM_EDGE` optionally selects the US or EU endpoint. See the
[shared telemetry setup](../../packages/telemetry/README.md).

The production dataset is `layerswap-landing-prod`. This app records browser errors,
Web Vitals, page views, active time, clicks on the main links, widget loading, and the
embedded widgets' own telemetry. It also reports widget
errors, except wallet rejections and background balance, gas and API failures.
