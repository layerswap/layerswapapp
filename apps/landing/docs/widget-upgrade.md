# Widget migration

## Monorepo integration (December 2026)

The app now uses the workspace React 19 catalog and local `@layerswap/widget-js`,
`@layerswap/wallet-core`, and `@layerswap/wallet-imtbl-passport` packages. The
standalone loader and its isolated CDN runtime are retained. Use the pnpm
commands in [the app README](../README.md) for current setup and checks.
The React 18 observations and validation below describe the original migration.
The app now declares `eslint-config-next` for lint validation.

Updated September 16, 2026 using the [official quickstart](https://docs.layerswap.io/widget/quickstart) and [migration guide](https://docs.layerswap.io/widget/advanced/migrate-to-widget-react).

- `@layerswap/widget-js` 1.0.0 is the current standalone loader. The verified production CDN channel served widget 2.1.0 during this update. The loader receives subsequent widget releases from that channel without rebuilding this app.
- Transfer guides use `mountWidget`; the deposit demo uses `mountDepositWidget`, both through the shared `RemoteWidget` React adapter. Their existing host layouts, network presets, and the demo's Solana USDC destination and recipient are preserved.
- Shared configuration and wallet defaults have stable references. Transfer-specific configuration is memoized. TON settings and configured Immutable Passport credentials are forwarded through `walletDefaults`.
- The old bundled widget, wallet aggregate, unused wallet peers, CSS imports, and associated transpilation workarounds are removed. The deposit widget now fetches its own settings through the CDN implementation; the obsolete SDK-specific SSR settings encoder is removed.
- Loading and failure states occupy the widget container. After a startup `ChunkLoadError`, “Try again” reloads the page to clear failed shared imports cached by Module Federation. Other failures, including a failed manifest fetch, retry in place. Pending mounts are serialized and torn down on route changes, so only one widget is mounted per page, including Strict Mode effect replay.
- The deposit frame permits its grid and flex children to shrink, keeping the card inside narrow mobile viewports without changing the layout.
- `/imtblRedirect` uses the standalone `imtblPassportLoginCallback` from `@layerswap/wallet-imtbl-passport` 2.1.0. Its `@layerswap/wallet-core` and Zustand peers remain installed. The callback is guarded against missing configuration and duplicate Strict Mode effect execution.

## React 18 compatibility

The documented React loader shares the host's React and React DOM. In local testing, CDN build `2.1.0-438870cdfb13` accessed React DOM 19 internals (`__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE.d`) and failed against this app's React 18.2.0 runtime.

The supported [standalone loader](https://docs.layerswap.io/widget/vanilla-js) gives the widget its own React root and bundled runtime. The adapter uses that public API, retains manifest-signature and chunk-integrity verification, and calls `destroy()` during cleanup. It does not share host React or alter the application's React version.

## Local verification

```sh
pnpm install --frozen-lockfile
pnpm --filter @layerswap/landing... build
pnpm --filter @layerswap/landing start
# In a second terminal:
pnpm --filter @layerswap/landing exec node scripts/check-seo.mjs
```

Verified locally: frozen lockfile installation, production build, all nine SEO sitemap targets, and no-JavaScript rendering and FAQ interactions on all seven transfer guides. Starknet and Fuel retain the existing desktop/mobile layout, selected network, and token picker. Browser checks also cover the wallet picker, live deposit card at 1440px, 390px, and 320px with no card clipping, loader retry after a blocked CDN request, and rapid client navigation while a mount is pending. No runtime or hydration exceptions occurred in those checks. No wallets were connected and no transfers were submitted.

To check retry behavior on `/transfer/starknet`, block one startup script under `cdn.layerswap.io/widget/assets/` before loading the page. Unblock it and click “Try again”. Verify that the page reloads once, requests the script again, and shows the form. Repeat with `cdn.layerswap.io/widget/v1/manifest.json` blocked instead. The form should recover without a page reload.

The original standalone verification could not run lint because `eslint-config-next` was missing; the workspace app now declares it. The Immutable callback's missing-credentials state was checked locally; the OAuth round trip requires a configured deployment.

## Deployment notes

- Use Node 22 or later, as declared in package.json; the standalone Immutable packages require it.
- Preserve the existing public transfer API key, TON configuration, and any Immutable credentials. The Immutable redirect URI remains `https://layerswap.io/imtblRedirect`.
- If the deployment adds a Content Security Policy, allow the loader's CDN and API requests according to [Widget delivery and security](https://docs.layerswap.io/widget/delivery-and-security). No application CSP was present in this repository.
- Verify real wallet authorization and the Immutable OAuth round trip in the deployed environment. Local UI verification does not submit transfers or prove wallet signing works.
