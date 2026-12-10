# Layerswap widget with Vite

A standalone React example that switches between a swap form and an ETH deposit on Ethereum. It imports the bundled widget, its stylesheet, and the EVM, Solana, Starknet and Bitcoin adapters.

## Run locally

From this directory, use Node.js 22.12 or later and Yarn 1.22.22.

```sh
yarn install --frozen-lockfile
yarn dev
```

Vite opens the app on port 3000 by default. Set `VITE_WALLET_CONNECT_PROJECT_ID` in `.env.local` to use your own WalletConnect project. The deposit tab uses a demo recipient. Set your own `destinationAddress` before using it for deposits.

The [app component](src/App.tsx) configures the wallet providers and deposit destination. The [Vite config](vite.config.ts) provides the Node polyfills used by the wallet libraries. Run `yarn build` to type-check and bundle the example.
