# Shared app telemetry

Private workspace package extracted from bridge. It contains the browser capture,
batching, sanitizer, page view, active time and Web Vitals reporting, Axiom handler,
and release/deployment helpers.

Each app creates a browser client with its own app name and starts it in
`instrumentation-client.ts`. Bridge keeps its swap and wallet tracking,
timeline exclusion, and local filesystem logger.

All four apps use the same Pages API handler. Explorer keeps its App Router UI
and uses `pages/api/axiom.ts` for telemetry, so no custom router adapter is needed.
The handler retains bridge's metadata format, validation, batch limits, and
Axiom forwarding. App-specific query fields remain in the app's configuration.
Landing, dashboard and explorer accept 64 KB per request and forward at most 1 MB;
bridge keeps 5 MB for both because it also accepts traces and older clients.
Explorer explicitly preserves its existing non-strict null checking because Next
otherwise enables it automatically when App Router and Pages API routes coexist.
Landing forwards widget errors while preserving its existing logger, skipping
wallet rejections and background diagnostics through `widget-errors`, the policy it
shares with bridge.

## What is recorded

| Event | Source |
|---|---|
| exceptions | uncaught errors, unhandled rejections, `console.error` |
| measurements | Web Vitals, from `TelemetryExperience` |
| `browser_experience` | page views and active time, from `TelemetryExperience` |
| `app_operation` | `telemetry.startOperation(name)`, reported once when it ends |
| `app_interaction` | clicks on `data-telemetry-action="…"`, or `captureInteraction` |

Pass `normalizePath` when paths contain user data, so only the route template is sent.
Return a placeholder such as `/[path]` for paths it does not recognize.
It also applies to URLs inside error messages, stacks and console text: this app's pages
become their template, scripts and styles keep their path and line numbers, and other
URLs keep only their origin. Query strings and fragments are dropped from all of them.
Pass `navigationKey` to `TelemetryExperience` when different pages share one template.
An operation's `route` is the page where it started.
Never put emails, keys, searched values or addresses in attributes.

## Streams and dashboards

Each app has its own Axiom dataset. Never point these apps at `layerswap-frontend-*`,
which belongs to bridge and the widget.

| App | Dataset |
|---|---|
| landing | `layerswap-landing-prod` |
| dashboard | `layerswap-dashboard-prod` |
| explorer | `layerswap-explorer-prod` |
| previews and local testing | `layerswap-apps-dev` |

`axiom/dashboards.mjs` defines the Axiom dashboards. Run it with `check` to test the
queries and `publish` to create or replace them. Publishing overwrites edits made in
Axiom; pass a uid, such as `layerswap-explorer`, to publish only that one. It needs a
token with dashboard access; the apps need only an ingest token.

## Setup

Build with `pnpm --filter @layerswap/telemetry build`, or include the app's
workspace dependencies in its build. Configure each app before starting/building:

```dotenv
AXIOM_TOKEN=your-ingest-only-token
AXIOM_DATASET=your-app-dataset
AXIOM_EDGE=https://us-east-1.aws.edge.axiom.co
```

The edge defaults to US; `https://eu-central-1.aws.edge.axiom.co` is also supported.
Credentials stay server-side. `withTelemetry` adds public build metadata and
endpoint paths to Next.js configuration, respecting the app's base path.
