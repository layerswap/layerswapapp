import { LAYERSWAP_API_KEYS, resolveApiVersion } from "@layerswap/utils";

export const apiKey = process.env.NEXT_PUBLIC_API_KEY?.trim() || LAYERSWAP_API_KEYS.mainnet;
// The explorer endpoint uses version=sandbox to return testnet records.
export const explorerVersion = resolveApiVersion(apiKey, process.env.NEXT_PUBLIC_API_VERSION) === "testnet" ? "sandbox" : "prod";
