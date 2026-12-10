# Layerswap widget playground

Preview the swap form, fixed-destination deposit form and standalone wallet picker in a Next.js app. Use the control panel to change themes, initial values and display modes and inspect the corresponding integration code.

## Run locally

Create `apps/widget-playground/.env.local` with a Layerswap API key for the network set you want to preview.

```dotenv
NEXT_PUBLIC_LAYERSWAP_API_KEY=YOUR_LAYERSWAP_API_KEY
NEXT_PUBLIC_API_VERSION=testnet
```

Set `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID` for WalletConnect and `NEXT_PUBLIC_TON_API_KEY` for TON. From the repository root, build the local workspace packages before starting Next.js.

```sh
pnpm install
pnpm build:packages
pnpm --filter widget-playground dev
```

Open the URL printed by Next.js. The [widget preview](src/components/LayerswapWidget.tsx) shows how the controls are passed to the widget and wallet picker. The [page](src/app/page.tsx) fetches network settings for the preview.
