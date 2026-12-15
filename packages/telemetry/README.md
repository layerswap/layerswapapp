# Shared app telemetry

Private workspace package extracted from bridge. It contains the existing browser
capture, batching, sanitizer, Axiom handler, and release/deployment helpers.

Each app creates a browser client with its own app name and starts it in
`instrumentation-client.ts`. Bridge keeps its swap, wallet, and engagement
tracking, timeline exclusion, and local filesystem logger.

All four apps use the same Pages API handler. Explorer keeps its App Router UI
and uses `pages/api/axiom.ts` for telemetry, so no custom router adapter is needed.
The handler retains bridge's metadata format, validation, batch limits, and
Axiom forwarding. App-specific query fields remain in the app's configuration.
Explorer explicitly preserves its existing non-strict null checking because Next
otherwise enables it automatically when App Router and Pages API routes coexist.
Explorer, dashboard, and landing currently capture browser exceptions only.
Landing also forwards widget errors while preserving its existing logger, skipping
wallet rejections and background diagnostics through `widget-errors`, the policy it
shares with bridge.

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
