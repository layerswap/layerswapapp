# widget-react-host example

Demonstrates a host app integrating `@layerswap/widget-react`, which loads
the Layerswap widget at runtime from a Module-Federation remote. The host supplies React and can share an existing wagmi config.

## Run locally

Requires Node.js >= 22.12.0 and Yarn 1.22.22.

```bash
cd examples/widget-react-host
yarn install --frozen-lockfile
yarn dev --host 127.0.0.1 --port 3001 --no-open
```

Then open `http://127.0.0.1:3001/`. The loader fetches and verifies the manifest
from its built-in production channel, then loads the `remoteEntry.js` it points
at and mounts the widget. The host cannot replace the manifest URL or disable
verification.

The page has two tabs: **Swap** mounts `LayerswapWidget` (the full swap form)
and **Deposit** mounts `LayerswapDepositWidget` (the fixed-destination funding
flow, pointed at a demo Base USDC/ETH recipient). They are tabs rather than
side-by-side because only one Layerswap widget may be live per page — the
widget keeps process-global state.

## What's in the host bundle

The host bundles the React loader and its JavaScript loading runtime. The CDN supplies the widget and its wallet adapters. The React loader shares the host's React and React DOM with the remote. This example also passes its [wagmi config](src/wagmi.ts) so a wallet connected in the host is available inside the widget.
