# @layerswap/ui-kit

Multi-chain wallet connection for React apps: `<LayerswapConnect>` connects EVM, Solana, Starknet, TON, Tron, Bitcoin, Fuel, Stellar and Paradex wallets through one component, in three modes.

| Mode | What it renders |
|---|---|
| `modal` | A button that opens the connect flow in a dialog, or a draggable sheet on mobile. |
| `drawer` | A button that opens the drawer Layerswap uses, sliding up inside a container you pass. |
| `inline` | The connect flow in place. Once connected, it shows the connected wallets. |

In `modal` and `drawer` modes the button turns into an account button once a wallet is connected, opening the connected wallets (copy, explorer, disconnect, connect another).

## Install

```bash
npm install @layerswap/ui-kit @layerswap/wallets
```

Import the stylesheet once:

```ts
import "@layerswap/ui-kit/index.css"
```

## Usage

```tsx
import { LayerswapConnect, fromViemChain, defineChain } from "@layerswap/ui-kit"
import { getDefaultProviders } from "@layerswap/wallets"
import { mainnet, base } from "viem/chains"

const chains = [
    fromViemChain(mainnet, { name: "ETHEREUM_MAINNET" }),
    fromViemChain(base, { name: "BASE_MAINNET" }),
    defineChain({
        name: "SOLANA_MAINNET",
        display_name: "Solana",
        chain_id: null,
        type: "solana",
        node_url: "https://api.mainnet-beta.solana.com",
        transaction_explorer_template: "https://solscan.io/tx/{0}",
        account_explorer_template: "https://solscan.io/account/{0}",
        token: { symbol: "SOL", asset: "SOL", contract: null, decimals: 9 },
    }),
]

const walletProviders = getDefaultProviders({
    walletConnect: { projectId: "<your project id>", name: "My app", description: "My app", url: "https://my.app", icons: [] },
})

export function Wallet() {
    return <LayerswapConnect mode="modal" chains={chains} walletProviders={walletProviders} />
}
```

### Props

| Prop | Description |
|---|---|
| `mode` | `"modal"`, `"drawer"` or `"inline"`. |
| `chains` | The chains to connect wallets on. EVM wallets need at least one EVM chain. |
| `walletProviders` | Wallet providers, usually `getDefaultProviders()` from `@layerswap/wallets`. |
| `version` | `"mainnet"` (default) or `"testnet"`, as in the Layerswap widget. |
| `theme` | Theme overrides, the same `ThemeData` the widget accepts. `THEME_COLORS` has the presets. |
| `appName` | Passed to wallet providers. |
| `onConnect`, `onDisconnect`, `onWalletsChange` | Called when wallets connect, disconnect, or the list changes. |
| `open`, `onOpenChange` | Modal and drawer modes: control the open state. |
| `container` | Drawer mode: the element the drawer slides up inside. It must be `position: relative` with `overflow: hidden`. Without it, the drawer slides up from the bottom of the page. |

### Reading state outside the component

```tsx
import { useLayerswapConnect } from "@layerswap/ui-kit"

const { wallets, isOpen, open, close, disconnect } = useLayerswapConnect()
```

The hook works anywhere on the page. A `ref` on `<LayerswapConnect>` exposes the same `open`, `close` and `disconnect`.

## Limits

- Only one `<LayerswapConnect>` can be mounted per page, because the wallet libraries underneath keep page-global state.
- It can't share a page with the Layerswap widget yet, for the same reason.
- Set your own WalletConnect `projectId`; without one, Layerswap's default project is used.

## Internal entry

`@layerswap/ui-kit/internal` exports the building blocks the Layerswap widget is built from (connectors list, drawer, modal, panel views, theme helpers). It is meant for Layerswap's own packages and may change without a major version.
