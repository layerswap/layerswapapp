// Import all wallet provider factories and types
//
// EVM is wired eagerly. Every other chain uses a descriptor (see
// ./descriptors/*) so the chain SDK stays out of the host's entry chunk.
// The widget preloads descriptors after page load, or sooner for session
// restoration and wallet interactions. Direct consumers can
// still `import { create<X>Provider } from "@layerswap/wallet-<chain>"`
// themselves if they want the eager path.

import type { BitcoinProviderConfig } from "@layerswap/wallet-bitcoin";
import { createBitcoinDescriptor } from "./descriptors/bitcoin";

import { createEVMProvider } from "@layerswap/wallet-evm";
import type { WalletDefaults, DefaultWalletProviderId } from "@layerswap/widget-types";
import type { EVMProviderConfig, WalletConnectConfig } from "@layerswap/wallet-evm";

import type { FuelProviderConfig } from "@layerswap/wallet-fuel";
import { createFuelDescriptor } from "./descriptors/fuel";

// `createImmutablePassportProvider` is intentionally NOT statically imported
// here. Calling it pulls `ImtblPassportService`, which in turn dynamic-
// imports `@imtbl/sdk` and related chunks (~993 KB Brotli) — even though
// Passport is only needed at the connect-modal level, a static import
// at the package root drags the SDK into every consumer's bundle
// (including the CDN remote).
//
// Pages that genuinely need the eager value imports (e.g. an OAuth
// callback page) should reach for them via
//   `import { createImmutablePassportProvider, imtblPassportLoginCallback }
//      from "@layerswap/wallets/eager/imtbl-passport"`
// — that subpath isolates the static graph so the cost stays in the
// chunks that actually use it.
import type { ImmutablePassportProviderConfig, ImtblPassportConfig } from "@layerswap/wallet-imtbl-passport";
import { createImmutablePassportDescriptor } from "./descriptors/imtblPassport";

import type { ParadexProviderConfig } from "@layerswap/wallet-paradex";
import { createParadexDescriptor } from "./descriptors/paradex";

import type { StarknetProviderConfig } from "@layerswap/wallet-starknet";
import { createStarknetDescriptor } from "./descriptors/starknet";

import type { SVMProviderConfig } from "@layerswap/wallet-svm";
import { createSVMDescriptor } from "./descriptors/svm";

import type { TONProviderConfig, TonClientConfig } from "@layerswap/wallet-ton";
import { createTONDescriptor } from "./descriptors/ton";

import type { TronProviderConfig } from "@layerswap/wallet-tron";
import { createTronDescriptor } from "./descriptors/tron";

import type { StellarProviderConfig } from "@layerswap/wallet-stellar";
import { createStellarDescriptor } from "./descriptors/stellar";

import { WalletProviderDescriptor, WalletProvider, WalletWrapper } from "@layerswap/wallet-core/types"
import { registerDefaultWalletConnectChains } from './walletConnectRegistry'
export { registerDefaultWalletConnectChains }

export { defineWalletDescriptor } from "./descriptors/defineWalletDescriptor";
export type { DescriptorNetworkOptions, DefaultWalletDescriptor } from "./descriptors/defineWalletDescriptor";

export { createBitcoinDescriptor };
export type { BitcoinProviderConfig };

export { createEVMProvider };
export type { EVMProviderConfig, WalletConnectConfig };

export { createFuelDescriptor };
export type { FuelProviderConfig };

export { createImmutablePassportDescriptor };
export type { ImmutablePassportProviderConfig, ImtblPassportConfig };
// For eager `createImmutablePassportProvider` / `imtblPassportLoginCallback`
// see the dedicated subpath: `@layerswap/wallets/eager/imtbl-passport`.

export { createParadexDescriptor };
export type { ParadexProviderConfig };

export { createStarknetDescriptor };
export type { StarknetProviderConfig };

export { createSVMDescriptor };
export type { SVMProviderConfig };

export { createTONDescriptor };
export type { TONProviderConfig, TonClientConfig };

export { createTronDescriptor };
export type { TronProviderConfig };

export { createStellarDescriptor };
export type { StellarProviderConfig };

/**
 * Configuration options for getDefaultProviders function. The same type as the
 * public `WalletDefaults` the CDN loaders accept.
 */
export type DefaultWalletConfig = WalletDefaults

/**
 * Creates and returns a default configuration of all wallet providers.
 *
 * Only EVM is wired eagerly. Every
 * other chain ships as a `WalletProviderDescriptor` — the real SDK is
 * dynamic-imported after page load or earlier wallet interaction/session
 * restoration. This keeps starknet,
 * @paradex/sdk, @ton/*, @tonconnect/sdk, @fuel-ts/*, @solana/web3.js,
 * tronweb (+ its transitive `validator`/`bignumber.js`), Stellar Wallets Kit,
 * @stellar/stellar-sdk, bitcoinjs-lib,
 * @bigmi, and the connector adapters out of the host's entry chunk.
 *
 * @param config - Configuration options for the wallet providers
 * @returns Array of configured wallet providers ready to be passed to LayerswapProvider
 *
 * @example
 * ```tsx
 * import { getDefaultProviders } from "@layerswap/wallets";
 * import { LayerswapProvider, Swap } from "@layerswap/widget";
 *
 * const walletProviders = getDefaultProviders({
 *   walletConnect: {
 *     projectId: 'your-project-id',
 *     name: 'Your App',
 *     description: 'Your App Description',
 *     url: 'https://yourapp.com',
 *     icons: ['https://yourapp.com/icon.png']
 *   },
 *   ton: {
 *     tonApiKey: 'your-ton-api-key',
 *     manifestUrl: 'https://yourapp.com/tonconnect-manifest.json'
 *   }
 * });
 *
 * export default function App() {
 *   return (
 *     <LayerswapProvider walletProviders={walletProviders}>
 *       <Swap />
 *     </LayerswapProvider>
 *   );
 * }
 * ```
 */
export function getDefaultProviders(config: DefaultWalletConfig = {}) {
    registerDefaultWalletConnectChains()
    const { walletConnect, ton, immutablePassport } = config;

    const providers: ((WalletProvider | WalletWrapper | WalletProviderDescriptor) & { id: DefaultWalletProviderId })[] = [
        // EVM — eager (common case, kept on the initial bundle).
        createEVMProvider({
            walletConnectConfigs: walletConnect,
        }),
        // Starknet — lazy. Pulls starknet/starkware-crypto on connect.
        createStarknetDescriptor(),
        // Fuel — lazy. Pulls @fuel-ts/* + @fuels/vm-asm on connect.
        createFuelDescriptor(),
        // Paradex — lazy. Drags @paradex/sdk → starknet → starkware-crypto.
        createParadexDescriptor(),
        // Bitcoin — lazy. Pulls bitcoinjs-lib + @bigmi + bn.js + tweetnacl.
        createBitcoinDescriptor(),
        // TON — lazy and conditional (only included when tonConfigs supplied,
        // matching the prior eager behaviour).
        ...(ton ? [createTONDescriptor(ton)] : []),
        // SVM (Solana) — lazy. Pulls @solana/web3.js + SolanaWalletConnectAdapter.
        createSVMDescriptor(walletConnect),
        // Tron — lazy. Pulls tronweb + its transitive validator/bignumber/protobuf.
        createTronDescriptor(),
        // Stellar — lazy. Pulls Wallets Kit, Reown, and the Stellar SDK on connect.
        createStellarDescriptor(walletConnect),
        // Immutable Passport — lazy and conditional. The SDK + service
        // init chain pulls ~993 KB Brotli; deferring it to first
        // connect-modal open removes that from the home page waterfall.
        // The OAuth redirect page (`/imtblRedirect`) imports the
        // eager factory + login callback directly so it still works.
        ...(immutablePassport ? [createImmutablePassportDescriptor(immutablePassport)] : [])
    ];

    return providers;
}
