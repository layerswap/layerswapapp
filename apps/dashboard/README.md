# Layerswap dashboard

## Development

This app is in `apps/dashboard` in the Layerswap UI pnpm workspace.
Use the workspace's Node.js 24 and pnpm 10.20.0. From the repository root:

```sh
pnpm install
cp apps/dashboard/.env.example apps/dashboard/.env.local
pnpm --filter @layerswap/dashboard dev --port 3001
```

The example environment serves the app at `http://localhost:3001/dashboard`.
Use `apps/dashboard/.env` or `.env.local` for local configuration. Without
`NEXT_PUBLIC_APP_BASE_PATH`, the app is served at `/`.

Run the existing checks from the repository root:

```sh
pnpm --filter @layerswap/dashboard test
pnpm --filter @layerswap/dashboard typecheck
pnpm --filter @layerswap/dashboard build
```

Dependencies use the root workspace catalog, install settings, and
`pnpm-lock.yaml`; there is no separate dashboard install or lockfile.

## Public fee claims

`/claim` is accessible without a dashboard login. It reads the connected wallet's
Vaultatory allocation on Base and sends `unlockAll(USDC, connectedWallet)` from
that wallet. Organization membership and the flag admitting new integrator fees
do not affect claims. Wallet libraries load only on the claim route.

Configure these **public, build-time** variables before building:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_VAULTATORY_ADDRESS` | The vault registered on Base for this deployment. Copy the actual registration; do not use a predicted CREATE2 address. |
| `NEXT_PUBLIC_BASE_RPC_URL` | A browser-accessible HTTPS Base RPC endpoint. Use origin restrictions and quotas for any public provider key. Local HTTP is accepted for loopback testing. |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | A WalletConnect project with the deployed dashboard origin allowed. |

All three are required. Missing or invalid configuration shows an unavailable
page. Reads also verify RPC chain ID 8453, the approved Vaultatory runtime hash,
and canonical Base USDC's six decimals. Verification failures prevent claims.
Different environments can use different registered vaults on Base; this page
does not follow the dashboard's mainnet/testnet statistics selector.

Recipients pay gas in ETH on Base. No approval or login signature is requested.
The displayed balance may change before execution; success uses the amount from
the confirmed `Unlocked` event. Submitted transaction hashes are stored per
wallet/vault/token/chain in session storage and resume tracking after a same-tab
reload. A timeout remains pending; it never triggers another transaction.

Before enabling a deployment, confirm the registered vault address, RPC access,
and WalletConnect allowed origins. Exercise an injected wallet and a mobile
WalletConnect session with an allocated development wallet. Check network
switching, rejection, reconnection, gas funding, and receipt confirmation.

The ABI is pinned to [Vaultatory v1 source](https://github.com/layerswap/layerswap-contracts/blob/fb39d184c83b163bf3089edce6849b752c1d569b/vaultatory/src/Vaultatory.sol).
`tests/fixtures/vaultatory-runtime.hex` contains the 2,652 runtime bytes returned
at offset 192 by the monorepo's pinned contract 42077 init code. Its keccak256 is
`0x00f2fd31b5f6091bc75c3e7e167e46adfd734b259c5c1031c24d0eb5baa62198`.

For the local EVM smoke test, start Anvil with `--chain-id 8453 --port 8547`,
then run `VAULTATORY_ANVIL_RPC=http://127.0.0.1:8547 pnpm --filter @layerswap/dashboard test tests/claim-anvil.test.ts`.
The test accepts only loopback Anvil endpoints, snapshots state, installs the
approved runtime and a local ERC20 fixture, and restores the snapshot afterwards.
`claim-token-runtime.hex` is compiled from `ClaimToken.sol` with solc 0.8.36,
optimizer enabled at 200 runs. Neither fixture is used by the application.

# Dashboard authentication

Google, GitHub and email sign-in use DashboardAPI directly. IdentityServer and `NEXT_PUBLIC_IDENTITY_API` are not used. Deploy with the matching DashboardAPI session implementation; old JWT cookies are rejected and users sign in again.

Configure `NEXT_PUBLIC_DASHBOARD_API` with the API origin and `NEXT_PUBLIC_APP_BASE_PATH` with `/dashboard` where applicable; email sign-in needs nothing else. Sign-in and write requests must come from the dashboard's own pages, which the server checks with the browser's `Sec-Fetch-Site` header (or, for browsers without it, an `Origin` naming the requested host), so no frontend address is configured. Google and GitHub callbacks are built from the host each request was sent to: register `https://{host}{NEXT_PUBLIC_APP_BASE_PATH}/api/auth/social/{google|github}/callback` with each provider, using a separate OAuth app for each environment that lists only that environment's callback, with wildcard matching off. Those lists are the only check on where a code can be sent. Provider client IDs and secrets belong in DashboardAPI's `DashboardSocialLogin` configuration, which alone turns a provider on; no client secret belongs in browser configuration.

The server validates OAuth state and PKCE and stores dashboard sessions in a host-only HttpOnly cookie scoped to the base path, so other apps on the same host never receive it. A sign-in in progress is held in `__Host-` cookies at the root path for up to 10 minutes, so subdomains can't plant them. Browser API calls pass through `/api/backend/organizations`; writes require an exact same-origin Origin header. Sessions expire after eight hours and logout revokes them in the backend; an expired session returns the user to the page they were on after signing in again. First GitHub links and non-Google-hosted mailboxes require email verification; returning linked accounts use their stable provider IDs. Users and organization memberships remain in the existing databases.

The backend repository's `docs/dashboard-authentication.md` covers secrets, retained user/notification services, staging checks and coordinated rollout/rollback. Before release, run the dashboard checks above and the live provider/email staging checks in that document.
