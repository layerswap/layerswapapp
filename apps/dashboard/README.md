# Layerswap dashboard

## Development

This app is in `apps/dashboard` in the Layerswap UI pnpm workspace.
Use the workspace's Node.js 24 and pnpm 10.20.0. From the repository root:

```sh
pnpm install
pnpm --filter @layerswap/dashboard^... build
cp apps/dashboard/.env.example apps/dashboard/.env.local
pnpm --filter @layerswap/dashboard dev --port 3001
```

Build the dashboard’s workspace dependencies once per clone and again when the
shared telemetry, wallet or UI packages change.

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

## Telegram support chats

**Chat with us** reuses the organization's private invite. For new groups, the
GramJS user account creates a supergroup with a dedicated bot as its only other
member. The first human who joins, excluding the creator and support accounts,
triggers the support invitations. Opening the link or requesting access does
not trigger them. Anyone with the private link can join, so keep it private.
New members can see earlier messages so support can read the first question.
If a membership update is missed, a join service message, a text message or
a caption can also trigger the invitation. The webhook neither stores nor
logs the message content.

### Deployment

The dashboard uses the existing organization GET and `PUT /api/organizations/{id}/telegram_group`.
It reads the organization back after a write to confirm which invite was saved.
A retry reuses an unconfirmed invite. If another invite won, the dashboard tries
to remove the unused group. A lost Telegram creation response pauses new
attempts for that organization for ten minutes.

Run both Telegram routes in the same Node.js process per userbot session.
The queue serializes access to GramJS within that process. Independent serverless
instances can open overlapping sessions or create duplicate groups. Pending
invites, cleanup retries and cooldowns live in memory and are lost on restart.
Confirmed invites remain on the organization.

### Webhook setup

1. Keep the server's existing `TG_USERBOT_API_ID`, `TG_USERBOT_API_HASH` and
   `TG_USERBOT_SESSION`. Set `TG_USERBOT_USER_ID` to the numeric user ID from
   `(await client.getMe()).id.toString()` in the GramJS login process.
   Verify this ID whenever rotating a session. Use the same account for pending
   groups. Set `TG_SUPPORT_TEAM_USER_IDS` to comma-separated user IDs. The
   first support account becomes the admin and must be the intended future
   owner. Use human accounts distinct from the creator. Make sure the userbot
   can resolve each account from contacts or a direct conversation and can
   add it to groups.
2. Create a dedicated bot for this deployment with [BotFather](https://t.me/BotFather).
   Use `/newbot`, then enable group membership with `/setjoingroups`. Set the
   token as `TG_JOIN_BOT_TOKEN` and generate `TG_WEBHOOK_SECRET` with
   `openssl rand -hex 32`. Keep both server-side.
3. Expose `/api/telegram/webhook` under the dashboard base path over public
   HTTPS. Run the following once from the repository root with the
   same server variables and `NEXT_PUBLIC_APP_BASE_PATH` in the environment or
   `apps/dashboard/.env.local`. Replace the example origin with the public
   origin, without the base path or a trailing slash.

   ```sh
   pnpm --filter @layerswap/dashboard telegram:register-webhook https://app.example.com
   ```

   This replaces the bot's [webhook](https://core.telegram.org/bots/api#setwebhook)
   and requests `chat_member` and `message` updates, one delivery at a time.
   **Re-register existing membership-only webhooks after deployment** to enable
   message recovery. Repeat when the URL, bot token or secret changes.
   Keep the same bot and userbot identities for pending groups.
   Both creation and recovery require the exact registered host and base path.
   Redirect aliases to the registered origin. Use a separate bot for previews.
   A mismatch returns 503 and logs only the two hosts on the server.

### Testing through an HTTPS tunnel

Use a separate test bot to keep the production webhook unchanged. Configure the
settings above in `apps/dashboard/.env.local`. Use a separate Telegram login
session for testing. Run the dashboard and point your
public HTTPS tunnel at `http://localhost:3000`, preserving the public host.

```sh
pnpm --filter @layerswap/dashboard dev --port 3000
```

From another terminal, register the public tunnel origin with the command above.
For example, with `https://tunnel.example.com` and an empty
`NEXT_PUBLIC_APP_BASE_PATH`, the callback is
`https://tunnel.example.com/api/telegram/webhook`. Open the dashboard at that
same public origin. An unsigned POST to the callback should return 403.

**Development saves the invite on the configured DashboardAPI organization
and invites real Telegram accounts.** Use a disposable test organization and
test support accounts. Keep the tunnel and server running through the join.

### Verification and recovery

Use a staging organization with no saved invite. Open its invite and verify
support receives nothing. Join from a separate Telegram account, send a
message immediately and check that support receives one invitation per person
and can see that message. Verify that the first configured support account
is an admin and that Telegram names it as the next owner when the creator
leaves. Reopening the link should reuse the same group.

DashboardAPI saves one permanent invite per organization. The webhook checks
the Telegram secret and calls `getChatAdministrators` before queuing a userbot connection.
It retries when a marked group has no listed owner and leaves confirmed foreign groups.
If the owner conflicts with the configured ID but the bot has the support
title, it logs the conflict and leaves the bot in place. Check the configured
ID and retry with a new message after correcting it.

For a matching owner, GramJS verifies the signed-in account ID before looking
up the group in its conversations. The userbot must own the group and have
promoted the dedicated bot to the `Support bot` admin role. Each attempt
invites only missing team members. It checks membership before promotion,
reads back the primary support account's admin role, then asks Telegram
[who would inherit the group](https://core.telegram.org/method/messages.getFutureChatCreatorAfterLeave).
If any check fails or Telegram selects someone else, both accounts stay and
the webhook returns 503 for retry. A late support join can resume the handoff
if a customer is already present. Once verified, the dedicated bot leaves
and the creator attempts to leave. Telegram may require the creator to stay.

Monitor the userbot's group limit, including groups where nobody joined.
If retries stop, check the bot's `getWebhookInfo`, server logs and team privacy
settings. After correcting the problem, a new customer message or join in a
pending group triggers another attempt. If the creator has already left and
Telegram names the wrong future owner, have the creator rejoin during
[Telegram's seven-day window](https://core.telegram.org/api/channel#leaving-groups-channels)
and verify ownership before leaving again.

## Public fee claims

`/claim` is accessible without a dashboard login. It reads the connected wallet's
Vaultatory allocation on Base and sends `unlockAll(USDC, connectedWallet)` from
that wallet. Organization membership and the flag admitting new integrator fees
do not affect claims. The claim and earnings routes use Layerswap Connect with
the same Base wallet configuration. Other routes do not load the wallet libraries.

Configure these **public, build-time** variables before building:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_VAULTATORY_ADDRESS` | The vault registered on Base for this deployment. Copy the actual registration; do not use a predicted CREATE2 address. |
| `NEXT_PUBLIC_BASE_RPC_URL` | A browser-accessible HTTPS Base RPC endpoint. Use origin restrictions and quotas for any public provider key. Local HTTP is accepted for loopback testing. |
| `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` | Optional. Overrides Layerswap’s default WalletConnect project for mobile and QR connections. Allow the deployed dashboard origin in the selected project. |

Claims require the vault address and RPC URL. Layerswap Connect manages wallet
discovery and reconnection. Public reads use the configured Base RPC even before
a wallet connects. Reads also verify RPC chain ID 8453, the approved Vaultatory runtime hash,
and canonical Base USDC's six decimals. Verification failures prevent claims.
Different environments can use different registered vaults on Base; this page
does not follow the dashboard's mainnet/testnet statistics selector.
Rebuild and redeploy the dashboard after changing `NEXT_PUBLIC_VAULTATORY_ADDRESS` in Vercel.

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

## Axiom telemetry

Browser telemetry uses the private `@layerswap/telemetry` workspace package.
Build workspace dependencies before starting the app. Set `AXIOM_TOKEN` and
`AXIOM_DATASET` in this app's deployment environment before starting or building.
`AXIOM_EDGE` optionally selects the US or EU endpoint. See the
[shared telemetry setup](../../packages/telemetry/README.md).

The production dataset is `layerswap-dashboard-prod`. This app records browser errors, Web Vitals, page
views, active time, API requests with their outcome and duration, sign-in, support
chat and fee claims. It never records emails, sign-in codes, API keys or webhook URLs.
