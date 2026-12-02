"use client";
import { useMemo, useState } from "react";
import { arbitrum, base, mainnet } from "viem/chains";
import { LayerswapConnect, useLayerswapConnect, defineChain, fromViemChain, type LayerswapConnectMode } from "@layerswap/ui-kit";
import { getDefaultProviders } from "@layerswap/wallets";

const walletConnect = {
  projectId: "Replace with your own WalletConnect project id",
  name: "Layerswap Connect Example",
  description: "Layerswap Connect Example",
  url: "https://example.com",
  icons: ["https://layerswap.io/app/symbol.png"],
};

// EVM chains come straight from viem; other chains use the shared network shape.
const chains = [
  fromViemChain(mainnet, { name: "ETHEREUM_MAINNET" }),
  fromViemChain(arbitrum, { name: "ARBITRUM_MAINNET" }),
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
];

const MODES: LayerswapConnectMode[] = ["modal", "drawer", "inline"];

export function Connect() {
  const [mode, setMode] = useState<LayerswapConnectMode>("modal");
  const [card, setCard] = useState<HTMLDivElement | null>(null);
  const walletProviders = useMemo(
    () => getDefaultProviders({ walletConnect }).filter(provider => provider.id === "evm" || provider.id === "solana"),
    [],
  );

  return (
    <main style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 24, padding: 24 }}>
      <h1>Layerswap Connect</h1>
      <div style={{ display: "flex", gap: 8 }}>
        {MODES.map((m) => (
          <button key={m} type="button" onClick={() => setMode(m)} disabled={m === mode}>
            {m}
          </button>
        ))}
      </div>
      {/* In drawer mode the drawer slides up inside this card. */}
      <div ref={setCard} style={{ position: "relative", width: "100%", maxWidth: 448, minHeight: 560, overflow: "hidden", borderRadius: 24, padding: 16 }}>
        <LayerswapConnect
          key={mode}
          mode={mode}
          chains={chains}
          walletProviders={walletProviders}
          container={mode === "drawer" ? card : undefined}
        />
      </div>
      <ConnectedWallets />
    </main>
  );
}

// `useLayerswapConnect` works anywhere on the page, outside the component too.
function ConnectedWallets() {
  const { wallets } = useLayerswapConnect();
  return (
    <ul>
      {wallets.map((w) => (
        <li key={`${w.providerName}:${w.address}`}>
          {w.providerName}: {w.address}
        </li>
      ))}
    </ul>
  );
}
