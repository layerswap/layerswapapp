# Layerswap UI

Layerswap's web interface and supporting packages for cross-chain token transfers.

## Local development

Requires Node.js 24 and pnpm 10. The bridge and explorer default to mainnet on
the production API at `https://api.layerswap.io`.

```bash
pnpm install
pnpm build:packages
pnpm dev
```

Use `pnpm dev:explorer` to run the explorer.

## Run against testnets

Add the testnet key to the `.env.local` file for the app you want to run
(`apps/bridge`, `apps/explorer`, or `apps/widget-playground`), then restart
its dev server.

```dotenv
NEXT_PUBLIC_API_KEY=Dz1jVir9WUD0gBWoGbOmS1oe5K4985SGptaZXjF4z9VVrvO5nC9q55h8TE/3CIESRxWdYVpPnz/H2BogL2eG+A
```

Mainnet and testnet share `https://api.layerswap.io`. The key selects the network.
Remove the override to use the built-in mainnet key.
