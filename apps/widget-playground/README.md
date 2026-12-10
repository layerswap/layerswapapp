# Layerswap widget playground

Preview the swap form, fixed-destination deposit form and standalone wallet picker in a Next.js app. Use the control panel to change themes, initial values and display modes and inspect the corresponding integration code.

## Run locally

The playground uses the production API at `https://api.layerswap.io` and
defaults to mainnet. For testnets, set `NEXT_PUBLIC_API_KEY` in
`apps/widget-playground/.env.local` and restart the dev server.
[Testnet setup](../../README.md#run-against-testnets)

Set `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` for WalletConnect and `NEXT_PUBLIC_TON_API_KEY` for TON. From the repository root, build the local workspace packages before starting Next.js.

```sh
pnpm install
pnpm build:packages
pnpm --filter widget-playground dev
```

Open the URL printed by Next.js. The [widget preview](src/components/LayerswapWidget.tsx) shows how the controls are passed to the widget and wallet picker. The [page](src/app/page.tsx) fetches network settings for the preview.
