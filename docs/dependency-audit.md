# Dependency audit — 2026-12-04

Original scope: the 24 projects in `pnpm-workspace.yaml`, plus all nine standalone examples. Each example retains its own package manager and lockfile; its results are reported separately below.

## Merge validation — 2026-12-21

Merged `origin/dev`'s shared telemetry package, dashboard wallet integration, and landing changes. The workspace now contains 27 projects. Manifest conflicts retain the patched Bigmi, Vercel flags, and Next.js versions while accepting the new workspace dependencies and removed landing animation dependencies. Telemetry's direct Next.js dependency uses the same patched 15.5.29 release. The regenerated lockfile adds no package versions, removes 11 unused versions, and preserves the existing security resolutions and Node 24.23.0 runtime.

Current audits of both the pre-merge and merged lockfiles report 10 findings: 3 high, 6 moderate, and 1 low. Compared with December 15, the advisory database now reports five moderate semver findings under [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6). All affected versions were present before this merge. No new overrides or advisory suppressions were added.

Frozen installation, package builds, strict widget lint, playground type checking, and production builds for bridge, dashboard, explorer, landing, and widget CDN pass. All 2,148 workspace tests and 92 bridge timeline tests pass; the optional Anvil test remains skipped. Three animation assertions failed when the timeline suite ran alongside production builds; all 92 tests passed when rerun after the builds finished. CDN bundles remain within budget at 603.4 KiB gzip. Landing retains one React Hook lint warning, and bridge retains the wallet SDK optional-dependency warnings.

## Merge validation — 2026-12-15

Merged `origin/dev`'s dashboard and landing imports, Bitcoin explorer fallback, telemetry metadata, and Vercel configuration changes. The workspace now contains 26 projects. The regenerated lockfile preserves the existing security resolutions and Node 24.23.0 runtime.

The imported apps initially raised the workspace audit from 5 to 48 findings. Direct upgrades resolve the additional findings: landing uses Next.js and `eslint-config-next` 15.5.29, and dashboard uses Vitest 4.1.12. Dashboard's existing Next.js range resolves to patched 16.5.1. No new overrides or advisory suppressions were added. The final audit returns to the same five findings as the pre-merge branch: 3 high, 1 moderate, and 1 low.

Frozen installation, all package builds, dashboard and landing production builds, and dashboard/bridge/Explorer/playground type checks pass. All 1,816 existing workspace tests, 307 dashboard tests, and 92 bridge timeline tests pass. Dashboard's optional local Anvil test is skipped because no Anvil endpoint is configured. Landing's build reports three React Hook lint warnings in the imported application code. Live wallet transactions and dashboard service integrations were not exercised.

## Merge validation — 2026-12-10

Merged `origin/dev`'s telemetry cleanup, production API configuration, documentation, and wallet reconnection changes. The bridge manifest retains the patched Bigmi and Vercel flags versions while removing the retired Faro dependencies. The regenerated lockfile adds the playground's workspace utility dependency, removes 32 unused package versions, and preserves all existing security resolutions and the Node runtime version.

Frozen installation, package builds, the bridge production build (including lint and type checking), 1,802 workspace tests, 92 bridge timeline tests, and Explorer/playground type checking pass. Test suites that initially encountered shared build outputs during regeneration pass when rerun after package builds finish. The bridge build retains the existing wallet SDK optional-dependency warnings. Current audits of the pre-merge and merged lockfiles report the same five findings: 3 high, 1 moderate, and 1 low.

## Merge validation — 2026-12-08

Merged `origin/dev`'s wallet API and UI-kit refactor while retaining the dependency security upgrades. The regenerated workspace lockfile adds no new package versions and removes unused Radix dependencies. The Dynamic example retains the network adapter required by its pinned published 2.7.1 SDK; workspace code uses the new `LayerswapNetwork` API.

Frozen installation, package builds, 1,827 workspace tests, 92 bridge timeline tests, bridge type checking, and the Dynamic and widget CDN production builds pass. CDN bundles remain within budget.

Current audits of both the pre-merge and merged workspace lockfiles report the same five findings: 3 high, 1 moderate, and 1 low. Compared with the December 4 results below, the advisory database now also flags Glob 7.2.3 under Explorer's ESLint 8 → file-entry-cache → flat-cache → rimraf path for [the ignore-pattern advisory](https://github.com/advisories/GHSA-c6wh-w8c3-cv3g). That dependency was present before this merge; the merge introduces no additional audit findings.

## Workspace results

| Stage | Critical | High | Moderate | Low | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original lockfile | 7 | 65 | 49 | 7 | 128 |
| Direct upgrades and compatible dependency refreshes | 2 | 31 | 17 | 3 | 53 |
| After targeted resolutions | 0 | 3 | 0 | 1 | 4 |

These are `pnpm audit --json` counts, including development dependencies. No advisories are ignored. The audit still exits nonzero for the four remaining findings described below.

## Direct dependency upgrades were checked first

| Dependency family | Selected release | Reason |
| --- | --- | --- |
| Next.js, bundle analyzer, ESLint config | 15.5.29 | Patch the three Next.js advisories while retaining Next 15. |
| Bitcoin libraries | bitcoinjs-lib 7.0.5, Bigmi client 0.10.7/core 0.9.5 | Update both the direct Bitcoin dependency and the Bigmi dependency path. |
| Rspack | core/CLI 2.3.6, dev server 2.2.3 | Remove the old Express, SockJS, webpack-dev-server, and proxy dependency tree. The dev server is now an explicit dependency, as required by Rspack 2. |
| Module Federation | enhanced/runtime 2.9.5 | Upgrade the remote builder and loader together; the new type tooling depends on patched adm-zip. |
| TypeScript ESLint parser | 8.74.0 | Replace the root parser's vulnerable minimatch dependency. |
| Changesets / rimraf | 3.1.0 / 6.1.4 | Update tooling dependency trees rather than introducing overrides for their obsolete versions. |
| PostCSS / Autoprefixer / css-loader | 8.5.34 / 10.7.1 / 7.1.5 | Refresh source-map, nanoid, browser data, and selector-parser paths. |
| Stellar SDK | 17.5.0 | Use its patched smol-toml dependency. |
| Solana packages | spl-token 0.4.15, web3.js 1.99.0, wallet adapters 0.19.40 | Check and use current compatible releases. These still retain bigint-buffer and Jayson 4. |
| Wagmi / WalletConnect | wagmi 2.19.5, core 2.22.1, connectors 6.2.0; WalletConnect 2.26.1 | Update the compatible Wagmi 2 family and direct providers. Adapt the custom MetaMask connector to the optional capability-shaped account result. |
| fflate / Socket.IO client / jsdom / Vercel flags adapter | 0.8.3 / 4.8.4 / 30.1.3 / 1.6.2 | Update direct dependency paths before considering transitive resolutions. |

Other latest parent releases were inspected before adding resolutions. In particular:

- Fuel 0.103.0 still pins `glob` 10.4.5, `handlebars` 4.7.8, `toml` 3.0.0, and `fflate` 0.8.2. Upgrading Fuel alone cannot resolve those findings.
- Tailwind Typography 0.5.20 still pins `postcss-selector-parser` 6.0.10.
- Next 16.5.0 requests patched sharp 0.35.6. That alternative was checked but not selected: this app uses custom webpack configuration and `next lint`, both requiring migration for Next 16. The supported Next 15 security patch was selected, with the existing sharp resolution advanced separately. See the [Next 16 migration guide](https://nextjs.org/docs/app/guides/upgrading/version-16).
- crypto-browserify 3.12.1, Solana buffer-layout-utils 0.3.0, Immutable wallet 2.25.0, TON 16.3.0, Starknet React 5.0.3, and Reown AppKit 2.0.0 still retain the relevant unpatched or legacy dependencies.

## Remaining transitive resolutions

The repository already uses root `package.json#resolutions`; pnpm records these as overrides in the lockfile. Existing security resolutions were updated for WebSocket 7/8, brace-expansion, fast-uri, js-yaml, minimatch, qs, sharp, socket.io-parser, Handlebars, and PostCSS. New resolutions cover decode-uri-component, Fuel's fflate/TOML/Glob, the pinned selector-parser 6 release, and Zod 4.

Jayson is upgraded to 5.1.0 instead of forcing its `stream-json` 1 dependency to incompatible version 3. Jayson 5 removes that dependency and retains the browser JSON-RPC interface used by Solana.

The old adm-zip and webpack-dev-server resolutions were removed after the direct build-tool upgrades removed their vulnerable paths. The old WalletConnect/Reown pins were also removed so they no longer prevent direct provider upgrades.

The Glob resolution uses 14.0.7: 13.0.7 fixes the original cancellation advisory but is affected by a newer ignore-pattern advisory.

The updated Coinbase SDK imports its optional x402 peers during server bundling. The EVM package declares those peers and their Solana Kit peer explicitly so Next.js can resolve them with `auto-install-peers=false`.

## Findings that cannot safely be cleared by a version override

| Package | Audit findings | Blocker |
| --- | ---: | --- |
| bigint-buffer 1.1.5 | 1 high | No patched release. The latest spl-token and buffer-layout-utils still depend on it. Removing it requires replacing that dependency path or an upstream fix. |
| elliptic 6.6.1 | 1 low | No patched release. It remains under crypto-browserify, legacy ethers, and wallet SDKs. A different crypto implementation is not a compatible version override. |
| zod 3.22.4 / 3.25.76 | 2 high | The fix is in 4.6.6+. Reown, TON, Starknet React, and older ABI tooling still use Zod 3. TON's `TonClient4` uses the one-argument `z.record(valueSchema)` API, which is incompatible with Zod 4. Only existing Zod 4 consumers are overridden. |

Upstream advisories: [bigint-buffer](https://github.com/advisories/GHSA-3gc7-fjrx-p6mg), [elliptic](https://github.com/advisories/GHSA-848j-6mx2-7j84), [Zod](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5).

## Validation

- Frozen lockfile installation succeeds with the repository's normal strict peer configuration.
- All 1,804 workspace tests pass, with no failures or skips. The lint-rule suite also passes all 46 tests, along with the local ESLint plugin tests.
- Package builds and production builds for bridge, explorer, widget-playground, and widget-cdn pass. The CDN build runs the strict widget lint check.
- The CDN's exposed modules remain within the 664.1 KiB gzip budget: Widget is 606.1 KiB and DepositWidget is 615.9 KiB.
- The Rspack 2 development server compiles and serves both the manifest and remote entry with HTTP 200.
- Targeted compatibility smoke checks pass for Fuel's TOML parser and Glob usage, Solana's browser Jayson client, the Fuel CLI, and Changesets.

The playground build reports missing API-key errors while fetching prerender data, but completes successfully. Live API behavior was not verified. The local CDN build emits an unsigned manifest because no signing key is configured; the standalone signature-verification command therefore reports a missing signature. Manifest verification unit tests pass, but production signing was not exercised.

The dependency refresh required small compatibility changes: MetaMask's connector now supports Wagmi's capability-shaped account results, public Viem helpers have explicit portable return types, and the Starknet discovery connector derives its RPC parameter type from its parent connector. Regression fixtures retain their original coverage while accommodating Viem URL normalization and Stellar's stricter transaction builder.

## Standalone examples

The same order was applied separately to each example: audit the original lockfile, upgrade direct dependencies and refresh their dependency trees, inspect newer parent releases, then apply transitive resolutions to the remaining fixable findings.

| Example | Manager | Original total | Final high | Final low | Final total |
| --- | --- | ---: | ---: | ---: | ---: |
| nextjs-app-router | Yarn | 295 | 10 | 9 | 19 |
| nextjs-page-router | Yarn | 287 | 10 | 9 | 19 |
| nextjs-rainbowkit | Yarn | 153 | 6 | 9 | 15 |
| nextjs-reown | Yarn | 174 | 8 | 9 | 17 |
| react-router-7 | Yarn | 307 | 13 | 10 | 23 |
| vite | Yarn | 163 | 9 | 9 | 18 |
| widget-react-host | Yarn | 82 | 5 | 1 | 6 |
| nextjs-dynamic | pnpm | 48 | 3 | 1 | 4 |
| foresight | npm | 42 | 20 | 0 | 20 |

Every final example audit has zero critical and zero moderate findings. Counts are native package-manager results, not comparable counts of unique advisories: Yarn counts affected dependency paths, and npm includes affected parent packages. Final counts come from the examples' normal dependency layouts. Foresight's 20 remaining findings all trace to the same Zod 3 advisory. Across the examples, the only remaining vulnerable packages are Zod 3, elliptic, and bigint-buffer, with the blockers described above.

These results use raw audits, including development dependencies. Existing `audit-ci` allowlists were not expanded. Dynamic's pre-existing `ignoreGhsas` entries were removed only in a temporary audit copy so its reported numbers include bigint-buffer and elliptic.

### Direct upgrades and override decisions

- Next 15 examples use 15.5.29; Foresight, which already used Next 16, uses 16.5.0. Vite examples use 7.3.8 and node-polyfills 0.28.0; the React Router example uses 7.18.7 throughout.
- Bigmi, Viem, Wagmi, RainbowKit, Privy, Dynamic, and the widget React host were upgraded directly. Reown uses matching AppKit/adapter 1.8.24 versions. The Vite example retains its existing Wagmi 3 major; other examples use the compatible Wagmi 2 family.
- The seven monolithic widget examples pin their direct Layerswap packages to the published stable 2.7.1 release. The old floating `next` tag mixed prerelease packages with stable shared dependencies and produced missing-export build failures. Dynamic's obsolete 1.0.0/2.0.0 shared-package overrides were removed.
- The direct upgrades made the Axios override unnecessary in Dynamic, RainbowKit, Reown, Vite, and widget-react-host, so those five overrides were removed. App Router, Pages Router, and React Router still need it for pinned Axios versions in transitive Stellar/Tron packages.
- Newer parent alternatives were checked before overrides: Dynamic 5.23.1 still pins i18next 23.4.6 and legacy Starknet dependencies; Reown 2.0.0 still retains older WalletConnect and Zod 3 dependencies. Fuel's latest release retains the vulnerable parser and file-tooling versions listed above. Those major upgrades would not clear the relevant findings.
- Existing Yarn `resolutions`, pnpm `overrides`, and npm `overrides` were updated in their native formats. They cover the remaining Axios, WebSocket, sharp, WalletConnect, Fuel tooling, and other vulnerable transitive paths. Zod overrides apply only to existing Zod 4 consumers. Dynamic also resolves i18next to 26.3.4; its actual locale integration passed interpolation, pluralization, and prototype-protection smoke checks after checking the [i18next migration guide](https://www.i18next.com/misc/migration-guide).

### Example compatibility and validation

The App Router, Pages Router, and React Router examples include TronWeb 6.5.2, which requires Node `^22.23.4 || ^24.22.1 || >=26.12.1`. Their engine declarations and README prerequisites now reflect that constraint. Validation uses Node 24.23.0 for these examples and Node 22.14.0 for Foresight, which declares Node 22.x.

Next examples declare the updated Coinbase SDK's x402/Solana Kit peers explicitly. Standalone Next tracing roots are explicit, and Pages Router includes the new Stellar adapter in its existing transpilation list. Dynamic's custom network adapter implements the new Stellar-network predicate. Reown and RainbowKit wrap paragraph text to satisfy the repository's existing JSX lint rule.

App Router and Pages Router now declare ESLint and its compatibility helper locally. Their flat configurations load Next 15's legacy presets through `FlatCompat`, following the [Next 15 ESLint documentation](https://nextjs.org/docs/15/app/api-reference/config/eslint). Previously the Next 16-style imports failed during lint initialization even though `next build` returned success.

React Router bundles the full `@layerswap/` namespace for SSR. Its previous explicit list omitted shared packages, causing Node to reject their extensionless imports when loading the built server entry.

Foresight's lockfile is generated and checked with npm 10.9.4, matching the npm major that [Vercel uses with Node 22](https://vercel.com/docs/package-managers). The earlier npm 11 installation passed locally but npm 10 rejected the override/peer layout during deployment. URI decoding is now overridden under `query-string`; WalletConnect's WebSocket 7 dependency is scoped separately from WebSocket 8 consumers. The redundant Zod 4 override was removed because its consumers already resolve patched releases. Clean-install lockfile validation passes with both npm 10 and npm 11, and the audit remains at 20 high findings attributable only to Zod 3.

Validation completed:

- All nine examples pass production builds. Yarn/pnpm frozen installations and Foresight's clean `npm ci` installation pass.
- Foresight also passes a fresh npm 10.9.4 installation and production build on Node 22.14.0 after correcting the Vercel lockfile compatibility issue.
- App Router and Pages Router pass their standalone lint commands; the final Next builds also complete lint and type checking without initialization errors.
- React Router passes its explicit typecheck and imports its built server entry successfully in Node. Vite's build includes TypeScript checking; Dynamic and Foresight also pass type checking.
- Targeted compatibility checks pass for Dynamic's updated i18next integration and Rimraf 5's glob-based cleanup with Glob 14.
- Final audits contain only the three documented upstream dependency issues. No new advisory suppressions were added.

Builds still emit wallet SDK peer/optional-dependency warnings and Vite bundle-size warnings. Live wallet connections and transactions were not exercised.

## Reproduction

```sh
pnpm install --frozen-lockfile
pnpm audit
pnpm build:packages
pnpm test:lint
pnpm -r --workspace-concurrency=1 --no-bail test
```

Lockfile regeneration encounters existing React 19 peer conflicts in older UI dependencies. Regeneration used a command-local `--strict-peer-dependencies=false`; `.npmrc` retains the project's strict peer policy. Frozen installation is verified separately.

Run standalone checks from each example directory, using the Node version required by its manifest:

```sh
# The seven Yarn examples
yarn install --frozen-lockfile
yarn audit --json
yarn build

# examples/nextjs-dynamic
pnpm install --ignore-workspace --frozen-lockfile
pnpm --ignore-workspace audit --json
pnpm build

# examples/foresight
npm ci
npm audit --json
npm run build
```

Dynamic's normal audit honors its existing `pnpm.auditConfig.ignoreGhsas`; remove that setting in a temporary copy of its manifest and lockfile to reproduce the unfiltered table. Raw audits exit nonzero because the documented upstream findings remain.
