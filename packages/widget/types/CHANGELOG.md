# @layerswap/widget-types

## 2.7.1

### Patch Changes

- Missing deposit addresses and replacement swaps are now reported as `transfer_blocked` lifecycle events. Manual instructions show an unavailable state instead of a loading placeholder. `SwapLifecycleStep` is now exported as a constant map, and late waiting observations no longer roll back progressed lifecycle steps.
- acaa41b: Polymarket swap creation now supplies the connected owner's Polygon address as
  `refund_address`, allowing backend token-swap routes to pass refund validation.
  `source_address` remains omitted because the Polymarket funder contract sends the
  transfer. Refunds go to the owner's Polygon wallet as USDC.e.

  Extended route funding now accepts only `wallet` or `deposit_address` (the default).
  The `depository` mode and `usesDepository` export have been removed. Integrations
  using regular wallet transfers should use `funding: 'wallet'`; deposit-address
  integrations can keep their existing mode.

## 2.7.0

### Minor Changes

- Read refuel availability from destination entries and refuel amounts from quotes. `NetworkRouteToken` is replaced by `Token`.
- 8f004b1: Read the EVM BalanceViewer contract from network metadata instead of a hardcoded list.
- Move provider-specific withdrawal rules into wallet adapters and share the withdrawal flow across providers. Withdrawal progress resets when the selected wallet changes.
- Keep transfer status controls visible after submission instead of replacing them with a balance warning. `transfer_blocked` is reported only by the control actually blocking the transfer.
- Warn when the native balance can't cover gas, showing the required fee and a refresh action. Wallet capabilities (EIP-5792) are read once per connection. If the wallet can pay gas in another token, the warning is hidden and gas is priced in the transferred token when enough of it remains.

## 2.6.0

### Minor Changes

- Add atomic approve-and-swap support for compatible EVM wallets, including WalletConnect. Discover wallet capabilities, submit approval and swap calls together, and track accepted or uncertain submissions without duplicate wallet requests.

  Add shared atomic batch types and prevent read-only WalletConnect capability and status requests from opening the wallet on mobile.

### Patch Changes

- Improve EVM gas estimates using deposit calldata and exact transaction values. Account for Monad gas fees and delegated-account reserves in Max and Adjust amounts, and resolve Hyperliquid fees when native token metadata is missing.

## 2.5.1

### Minor Changes

- 2463dd2: Switch the wallet to the source chain from the send button instead of a separate step.
  - The standalone "Switch network" button on the wallet withdrawal step is gone. When the connected wallet reports a chain other than the swap's source chain (EVM and Fuel wallets), tapping the send button now asks the wallet to switch and continues to swap creation and the transaction or gasless signature prompt without another tap. A switch the wallet completes without asking shows nothing; if the wallet is still waiting after a second, the button reads "Switching network" with a "confirm in your wallet" message. Already-approved WalletConnect chains switch locally with no wallet prompt. Rejections and failures keep the button as "Try again" with the "Network switch failed" message.
  - `ChangeNetworkButton` is no longer exported from `@layerswap/widget/internal`.
  - Preview snapshots (`@layerswap/widget/internal`): `Page2WalletState` drops `{ kind: 'network' }`; the send state gains `networkSwitch` (`'pending' | 'rejected' | 'still-waiting' | 'timeout'`) rendered through the send button, and `ChangeNetworkView` is removed.
  - `onSwapLifecycle` still emits `network_switch_started`, `network_switched`, `network_switch_rejected` and `network_switch_failed`; their `path` is now `SendTransactionButton`.
  - The switch waits at most 60 seconds for the wallet, so an in-app browser that never answers a dismissed prompt no longer leaves the send flow stuck; the attempt is reported with `reasonCode: timeout`.
  - New `WalletErrorReasonCode` `request_pending` (`@layerswap/widget-types`), recognised by `normalizeWalletErrorCode` from EIP-1193 `-32002` and "already pending" / "already processing" messages. A second tap while the wallet still shows the switch prompt is reported as `network_switch_failed` with `reasonCode: request_pending` and tells the user to confirm the pending request in the wallet.
  - `@layerswap/wallet-fuel`: `switchChain` now rethrows after logging instead of swallowing the failure, so the send flow stops rather than transferring on the wrong network.

- - Add frontend swap workflows and live Min, 50%, and Max amount presets.
  - Improve swap progress, previews, slow-route warnings, and amount validation.
  - Fix retry handling, Hyperliquid withdrawal precision, TON wallet connections, and Pocket Universe compatibility.
  - Improve transaction summaries and balance diagnostics.

### Patch Changes

- a9c35f8: RPC health checks are now opt-in and scoped to the network being asked about.
  - `createEVMProvider` no longer adds the wallet RPC health check by default. Pass `rpcHealthCheckProviders: [new EVMRpcHealthCheckProvider()]` (now exported from `@layerswap/wallet-evm`) to keep the probe and the "add RPC" prompt.
  - The probe measures the wallet's active chain; its verdict now carries that `chainId`. `useRpcHealth(network)` reports unknown health while the wallet is on another chain, so an unhealthy RPC on the chain being left no longer replaces the send button that switches away from it.
  - `suggestRpcForCurrentChain` from `useRpcHealth(network)` now adds the RPC for `network`'s chain rather than the wallet's current chain.

- 419387b: Keep Solana's rent-exempt minimum when Max or Adjust amount is used on native SOL, so the transfer no longer leaves a sub-rent balance that fails wallet simulation. Gas estimates may now report a `reserve` that must stay in the account.
- 34da257: Show generic Starknet execution failures as wallet errors instead of user rejections. Preserve nested provider codes in lifecycle events and allowlisted RPC simulation/revert details in error reports, with bounded serialization. Expose the wallet-reported version when available for diagnostics.
- a2136b6: Match mobile wallet-request recovery to the WalletConnect session that received
  the request. Recorded requests now carry their session `topic`, and EVM and
  Solana WalletConnect wallets expose theirs as `Wallet.metadata.walletConnectTopic`.
  Wallets connected through the generic WalletConnect connector recover their
  requests, and another wallet app using the same account no longer does.

  Let users reopen the wallet's pending request without submitting it again.

  Show reconnect guidance when the wallet disconnects during source-network
  readiness, and report readiness failures that happen before a network switch.

## 2.4.0

### Minor Changes

- Expose shared Layerswap API contracts from `@layerswap/widget-types`.
  - Export `ApiError`, `LSAPIKnownErrorCode`, `ApiResponse`, and `EmptyApiResponse` so consumers can use API contracts without importing the widget runtime.
  - Update the widget to consume the shared contracts and retain its model re-exports.

### Patch Changes

- Reduce repeated balance requests and report API failures consistently.
  - Keep failed EVM multicall results instead of immediately repeating each failed token balance request against the same RPC.
  - Report balance failures once per fetch through the balance resolver instead of emitting an additional error for every failed token.
  - Report unauthenticated API failures through the widget's `APIError` handler, matching authenticated requests. Expected transaction-status 404 responses and ignored API error codes remain excluded from reporting; request rejection and polling behavior are preserved.

- Route mobile WalletConnect signing requests to the wallet that owns the selected session.
  - Export `subscribeWalletRequests` from wallet-core. EVM and Solana WalletConnect connectors open the session's wallet after the signing request reaches the relay, using the request ID and session topic. Link-mode sessions retain the SDK's app link behavior.
  - Resolve deep links from session metadata and matching registry metadata, including native and universal mobile links, with the MetaMask app link workaround.
  - Add optional `Wallet.metadata.evmConnectorUid` and use the selected connector for EVM transfers and gasless signatures. Ambiguous or disconnected selections require reconnection instead of falling back to another wallet using the same address.
  - Clean up signing-request listeners when connectors are replaced or reset.

## 2.3.0

### Minor Changes

- 95d95a1: Report gasless authorization API failures as their own lifecycle step.
  - New repeatable `onSwapLifecycle` step `gasless_authorization_failed` (stage `input_transfer`, outcome `failed`, action `authorize_deposit`). It is emitted when Layerswap's API refuses a signed gasless authorization, or when refreshing an expired authorization fails (`reasonCode: 'deposit_action_refresh_failed'`). These were previously reported as `wallet_action_failed`, which is now reserved for wallet signing failures. An exhaustive `switch` over `SwapLifecycleStep` needs a case for it.
  - The re-sign after an expired gasless authorization now emits its own `wallet_prompt_opened`, so every wallet request has one.
  - When gasless is marked unavailable (and the retry or switch-to-standard options are offered) is unchanged.

- 31d0d1f: Share lifecycle step categories and bound telemetry dedup state.
  - `@layerswap/widget-types` exports `SWAP_LIFECYCLE_TRANSACTION_STEPS`, `SWAP_LIFECYCLE_REPEATABLE_STEPS`, `SWAP_LIFECYCLE_ATTEMPT_START_STEPS` and `SWAP_LIFECYCLE_TRACKING_STEPS` (steps that show a swap being watched before its outcome, as opposed to opened from a URL or history) alongside `SWAP_LIFECYCLE_PHASE_STEPS`, so consumers deduplicating `onSwapLifecycle` observations no longer keep private copies of these lists, and `createRandomId` for UUID generation with a fallback on platforms without `crypto.randomUUID`.
  - The three category tuples are the source of truth for `SwapLifecycleStep`: the union is derived from `SwapLifecyclePhaseStep | SwapLifecycleTransactionStep | SwapLifecycleRepeatableStep` (each also exported), so a new step must be placed in exactly one category or the build fails. `SWAP_LIFECYCLE_ATTEMPT_START_STEPS` is typed as a subset of the repeatable steps.
  - `@layerswap/widget-types` exports the shared dedupe primitive every consumer applies: `lifecycleObservationKey(event)` returns the per-swap slot an observation occupies (`'phase'` for phase steps, the step itself for transaction steps, `undefined` for repeatable steps, which are always delivered; type `SwapLifecycleObservationKey`) and `lifecycleObservationFingerprint(event)` returns what makes a slotted observation new (step, outcome, status, phase, reasonCode, occurrenceId and the four transaction hashes; never the swap id or enrichment such as addresses and confirmation counts). The host callback dedupe and `onTelemetry` in `@layerswap/widget` use them, as does the bridge's telemetry recorder, so no consumer is stricter than the public `onSwapLifecycle` contract. The contract is specified by `packages/widget/types/tests/fixtures/lifecycle-sequences.json`, which every consumer's test suite replays.
  - `@layerswap/widget/internal` exports `useClientLayoutEffect`.
  - `onTelemetry` widget flow events start a new journey on every `form_submitted`: the previous swap id and its transfer, deposit and completion flags are cleared instead of leaking into the next swap submitted from the same form.
  - Host callback deduplication keeps state for at most 64 recently observed swaps.
  - `flow_closed` derives its outcome from the same resolved status the Processing panel renders instead of the raw API status, including client-detected input failures (gasless authorization expired/insufficient/rejected, or a failed input transaction), so closing after "Transfer complete" reports `succeeded` and closing after "Transfer failed" reports `failed` with the failure reason code (the same `reasonCode` as the preceding `swap_failed` row) rather than `abandoned`; closing after a completed refund reports the new `SwapLifecycleOutcome` `refunded` (reason code: the swap's fail reason, else `refunded_flow_closed`) instead of `succeeded`; the event now also carries `phase`. The resolved status is computed once in `SwapDataProvider` and read by every consumer through the parameterless `useResolvedSwapStatus()`, so the panel, the retry controls and the lifecycle report cannot disagree.

- 5bd03c7: Separate internal errors from public reports and backend observation from UI state.

  **Migration:** `onError` and `setErrorLogger` receive allowlisted data. `cause` is an
  `ErrorSummary`, and response payloads expose only server error codes/messages.
  Hosts reading arbitrary response properties or Axios/provider internals must use
  the summary fields. Internal producers use `ErrorReportInput` and can still pass
  original errors to `ErrorHandler`; thrown errors and retry classification are unchanged.
  Provider/RPC URLs are reduced to scheme and host; Layerswap API routes keep their path.

  `setErrorLogger(logger)` only replaces the destination. Reason classification on the
  original error is registered separately with `setErrorClassifier`, so replacing the
  logger cannot drop it. Engine-owned error getters (`DOMException` name/message/code,
  prototype `stack` accessors) are read; other accessors are never invoked.

  Backend status callbacks now come from the swap provider and observe every status
  before notification filtering. Existing swaps establish a silent baseline. Wallet
  retries and modal resets never repeat an unchanged API status; use `onSwapLifecycle`
  for wallet attempts. Notification `path` is now `SwapDataProvider`.

  Polling uses backend status and settlement data, independently of local transfer
  failure or gasless expiry. Completed swaps keep polling until output/refuel details
  arrive. Early UI completion cannot suppress the final backend status transition.

- bdf46a0: Add `onSwapLifecycle` and `onTelemetry` host callbacks and share their event contracts.
  - `onSwapLifecycle` reports swap journey steps (form submission, swap creation, wallet connection, wallet prompts, rejections and failures, submitted transactions, phase changes, flow close) as `SwapLifecycleEvent`, with `stage`, `outcome` and `reasonCode`.
  - `onTelemetry` is an optional, vendor-neutral analytics sink. It receives versioned `WidgetTelemetryEvent` payloads (`widget_flow`, `widget_interaction`, `widget_operation`) with primitive-only attributes, including operation outcomes and durations for quotes, limits, swap creation, deposit actions, balance and gas lookups, wallet connection, wallet transfers and gasless authorization.
  - The deposit widget (`LayerswapDepositWidget` / `mountDepositWidget`) now reports its journeys too: `form_submitted` on `onSwapLifecycle` (`action: 'auto'` for the deposit-address method, including a prefetched swap handed over at mount with `path: 'DepositPrefetchProvider'`; `action: 'continue'` for the wallet method) and `widget_flow` events with `form_mode` `deposit-widget-address` / `deposit-widget-wallet`. Every `widget_flow` event carries `form_mode` (also `cross-chain`, `exchange`, `deposit-address` for the swap widget tabs). The `form_edited` interaction is no longer emitted without a mounted form, so it can never fire once per keystroke.
  - `@layerswap/widget-types` exports the event contracts: `SwapLifecycleEvent`, `SwapLifecycleStep`, `SwapLifecycleStage`, `SwapLifecycleOutcome`, `SWAP_LIFECYCLE_PHASE_STEPS`, `TransferBlockedReasonCode`, `WalletErrorReasonCode`, `CallbackError`, `SideEffectError`, `WidgetTelemetryEvent`, `WidgetTelemetryHandler`, `WidgetTelemetryAttributes`, `WidgetTelemetryData`, `WidgetFlowStep`, `WidgetOperation` and `WidgetOperationOutcome`.
  - `swap_created` and `swap_creation_failed` are mutually exclusive per creation attempt; `swap_creation_failed` means no swap id was obtained. Failures of post-creation side effects (extended-route record, recent-routes persistence, `onSwapCreate`) are reported to `onError` as the new `SideEffectError` (`operation`, `swapId`) and do not reject swap creation. `CallbackError` and `SideEffectError` are new members of `ErrorEventType`; an exhaustive `switch (event.type)` over it needs cases for them. The in-widget gasless-unavailable prompt after creation is set only when the API refused a `use_gasless` request, not for pre-request failures or an id-less response.
  - `WidgetCallbacks` is now typed against those contracts: `onError` receives `ErrorEventType` and `onSwapStatusChange` receives `SwapStatusEvent` instead of `unknown`. Existing handlers keep compiling (a handler that accepted `unknown` accepts the narrower event) and can now drop their casts.
  - `setErrorLogger` wraps the host logger with `createSafeErrorLogger`: a throwing or recursive `onError` handler falls back to console logging instead of breaking the widget. `createSafeErrorLogger`, `defaultErrorLogger`, `reportErrorLoggerFailure` and the `ErrorLogger` type are exported.
  - Error events carry an `occurrenceId` (`getErrorOccurrenceId`) so the same error reported through several paths can be correlated, and retain diagnostic name, message and stack as data. Every error passes through the shared reporting boundary: `cause` becomes an allowlisted, bounded summary and response bodies contribute only error codes/messages. URLs omit query, fragment and userinfo, and provider/RPC URLs (including those inside messages) are reduced to scheme and host; raw HTTP/provider errors, request headers and bodies never reach host loggers; its `occurrenceId` matches the `swap_creation_failed` lifecycle event of the same failure.

## 2.2.0

### Minor Changes

- Global improvements and bug fixes

## 2.1.0

### Minor Changes

- Global fixes and improvements

## 2.0.1

### Major Changes

- Wallet connection readiness fixes

## 1.0.0

### Major Changes

- 3e34e07: Initial public release — shared TypeScript contracts for the Layerswap widget and wallet packages, extracted from `@layerswap/widget` and `@layerswap/utils`.

  Includes the integrator-facing config contracts (`WidgetConfig`, `WidgetCallbacks`, `WidgetProps`, `WalletDefaults`, `WalletProviderId`), network and route models (`NetworkType`, `Network`, `NetworkWithTokens`, `Token`, `NetworkRoute`), wallet models (`Wallet`, `InternalConnector`, `WalletConnectConfig`), theme types (`ThemeData`, `ThemeColor`, `StatusColor`), `SwapStatus`, error/event types, and the balance/gas/contract resolver contracts. Framework-agnostic by construction — the package carries no dependency on React.
