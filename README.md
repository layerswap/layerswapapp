# Layerswap UI

Layerswap's web interface and packages for cross-chain token transfers.

## Choose a package

| To… | Start with |
| --- | --- |
| Embed a CDN-loaded swap or deposit form in React | [@layerswap/widget-react](packages/widget/react/README.md) |
| Mount the same form in a DOM element from JavaScript | [@layerswap/widget-js](packages/widget/js/README.md) |
| Bundle the widget with your app and supply wallet adapters | [@layerswap/widget](packages/widget/core/README.md) |
| Add a standalone multi-chain wallet picker | [@layerswap/ui-kit](packages/ui-kit/README.md) |
| Configure the default wallet providers or load selected chains on demand | [@layerswap/wallets](packages/wallets/all/README.md) |
| Build a custom wallet adapter or consume the headless registry | [@layerswap/wallet-core](packages/wallets/core/README.md) |
| Share widget config, network, wallet and event types | [@layerswap/widget-types](packages/widget/types/README.md) |
| Validate addresses, format token amounts or reuse the widget's hooks | [@layerswap/utils](packages/utils/README.md) |

**Individual wallet adapters** · [Bitcoin](packages/wallets/adapters/bitcoin/README.md) · [EVM](packages/wallets/adapters/evm/README.md) · [Fuel](packages/wallets/adapters/fuel/README.md) · [Immutable Passport](packages/wallets/adapters/imtblPassport/README.md) · [Paradex](packages/wallets/adapters/paradex/README.md) · [Solana](packages/wallets/adapters/svm/README.md) · [Starknet](packages/wallets/adapters/starknet/README.md) · [Stellar](packages/wallets/adapters/stellar/README.md) · [TON](packages/wallets/adapters/ton/README.md) · [Tron](packages/wallets/adapters/tron/README.md)

## Local development

Use Node.js 24 and pnpm 10.20.0. The bridge, explorer, and widget playground
default to mainnet on the production API at `https://api.layerswap.io`. From
the repository root, install dependencies, build the libraries, and start the
bridge.

```sh
pnpm install
pnpm build:packages
pnpm dev
```

Use `pnpm dev:explorer` to run the explorer.

To work on one package, pnpm's trailing `...` filter includes its workspace dependencies. For example, these commands build the JavaScript loader and run its tests.

```sh
pnpm --filter @layerswap/widget-js... build
pnpm --filter @layerswap/widget-js test
```

## Run against testnets

Add the testnet key to the `.env.local` file for the app you want to run
(`apps/bridge`, `apps/explorer`, or `apps/widget-playground`), then restart
its dev server.

```dotenv
NEXT_PUBLIC_API_KEY=Dz1jVir9WUD0gBWoGbOmS1oe5K4985SGptaZXjF4z9VVrvO5nC9q55h8TE/3CIESRxWdYVpPnz/H2BogL2eG+A
```

Mainnet and testnet share `https://api.layerswap.io`. The key selects the network.
Remove the override to use the built-in mainnet key.

## Apps and examples

- [Bridge](apps/bridge/README.md) and [Explorer](apps/explorer/README.md) are the web apps for making transfers and looking them up.
- [Widget playground](apps/widget-playground/README.md) lets you preview integration settings. The [widget CDN](apps/widget-cdn/README.md) builds and serves the remote used by the two loaders.
- The [integration examples](examples/) are standalone projects. Run the install command in the example's own README from its directory unless it specifies another working directory.
- The workspace's [ESLint plugin](eslint-plugins/eslint-plugin-no-conditional-literals-in-jsx/README.md) checks JSX text used in the widget.
