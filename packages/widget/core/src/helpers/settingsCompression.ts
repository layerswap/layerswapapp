import { Exchange } from "../Models/Exchange";
import { LayerSwapSettings } from "../Models/LayerSwapSettings";
import { NetworkRoute, Token, NetworkWithTokens } from "@layerswap/widget-types";
import { ExtendedRouteFlags } from "@layerswap/widget-types";
import { gunzipSync, gzipSync, strFromU8, strToU8 } from "fflate";

const ROUTE_TOKEN_FIELDS = ["status", "supports_gasless_deposit", "gasless_standard", "source_rank", "destination_rank"] as const;
type RouteTokenField = typeof ROUTE_TOKEN_FIELDS[number];

/** Consecutive tokens sharing a value: `[count, value]`, or `[count]` when the value is undefined. */
type ValueRun = [count: number, value?: unknown];

type CompactRoute = {
    name: string;
    refuel_asset?: NetworkRoute["refuel_asset"];
    source_rank?: number;
    destination_rank?: number;
    /** Ranges of the network's own token list, in route order. */
    tokens: [start: number, count: number][];
    /** Only the fields that differ from the network's tokens. */
    overrides: Partial<Record<RouteTokenField, ValueRun[]>>;
    /** Tokens the network list lacks, stored whole with their position in the route. */
    unlisted?: [index: number, token: Token][];
    deposit_methods?: string[];
};

/** A route whose network is missing from the network list, stored whole. */
type UnlistedRoute = { route: NetworkRoute };

type CompactNetwork = Omit<NetworkWithTokens, "tokens"> & { token_count: number };

type TokenColumn = {
    key: string;
    values: unknown[];
    /** Tokens without this key, so an absent field is not restored as null. */
    absent?: number[];
};

export type CompressedLayerSwapSettings = {
    __compressedSettingsV2: true;
    networks: CompactNetwork[];
    /** Tokens of every network, concatenated in network order and stored per field. */
    tokenColumns: TokenColumn[];
    sourceExchanges: Exchange[];
    sourceRoutes: (CompactRoute | UnlistedRoute)[];
    destinationRoutes: (CompactRoute | UnlistedRoute)[];
    featureFlags?: ExtendedRouteFlags;
};

export type EncodedLayerSwapSettings = {
    __encodedSettingsV1: true;
    algorithm: "gzip-base64";
    payload: string;
};

export type MaybeCompressedSettings = LayerSwapSettings | CompressedLayerSwapSettings | EncodedLayerSwapSettings;

const decodedSettingsCache = new Map<string, LayerSwapSettings | null>();

function bytesToBase64(bytes: Uint8Array): string {
    if (typeof Buffer !== "undefined") {
        return Buffer.from(bytes).toString("base64");
    }

    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, i + chunkSize);
        binary += String.fromCharCode(...chunk);
    }
    return btoa(binary);
}

function base64ToBytes(value: string): Uint8Array {
    if (typeof Buffer !== "undefined") {
        return Uint8Array.from(Buffer.from(value, "base64"));
    }

    const binary = atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

function toTokenColumns(tokens: Token[]): TokenColumn[] {
    const keys = new Set<string>();
    for (const token of tokens) {
        for (const key in token) keys.add(key);
    }

    return [...keys].map(key => {
        const values = tokens.map(token => token[key as keyof Token]);
        const absent = values.flatMap((value, index) => value === undefined ? [index] : []);
        return absent.length ? { key, values, absent } : { key, values };
    });
}

function fromTokenColumns(columns: TokenColumn[]): Token[] {
    const tokens: Record<string, unknown>[] = Array.from({ length: columns[0]?.values.length ?? 0 }, () => ({}));
    for (const { key, values, absent } of columns) {
        const absentIndexes = absent && new Set(absent);
        for (let i = 0; i < tokens.length; i++) {
            if (!absentIndexes?.has(i)) tokens[i][key] = values[i];
        }
    }
    return tokens as unknown as Token[];
}

function toRuns(values: unknown[]): ValueRun[] {
    const runs: ValueRun[] = [];
    values.forEach((value, index) => {
        if (index > 0 && value === values[index - 1]) runs[runs.length - 1][0]++;
        else runs.push(value === undefined ? [1] : [1, value]);
    });
    return runs;
}

function compactRoutes(routes: NetworkRoute[] | undefined, networks: NetworkWithTokens[]): (CompactRoute | UnlistedRoute)[] {
    const networksByName = new Map(networks.map(network => [network.name, network]));

    return (routes || []).flatMap((route): (CompactRoute | UnlistedRoute)[] => {
        const network = networksByName.get(route.name);
        const networkTokens = network?.tokens || [];
        const indexBySymbol = new Map(networkTokens.map((token, index) => [token.symbol, index]));
        // V1 route tokens carry no metadata of their own, so unlisted ones are unusable.
        const usableTokens = (route.tokens || []).filter(token => indexBySymbol.has(token.symbol) || token.asset);
        if (usableTokens.length === 0) return [];
        if (!network) return [{ route: { ...route, tokens: usableTokens } }];

        const routeTokens = usableTokens.filter(token => indexBySymbol.has(token.symbol));
        const unlisted = usableTokens.flatMap((token, index): [number, Token][] => indexBySymbol.has(token.symbol) ? [] : [[index, token]]);
        const indexes = routeTokens.map(token => indexBySymbol.get(token.symbol)!);
        const tokens: CompactRoute["tokens"] = [];
        for (const index of indexes) {
            const last = tokens[tokens.length - 1];
            if (last && last[0] + last[1] === index) last[1]++;
            else tokens.push([index, 1]);
        }

        const overrides: CompactRoute["overrides"] = {};
        for (const field of ROUTE_TOKEN_FIELDS) {
            const networkValues = indexes.map(index => networkTokens[index][field]);
            const values = routeTokens.map((token, i) => token[field] === undefined ? networkValues[i] : token[field]);
            if (values.some((value, i) => value !== networkValues[i])) overrides[field] = toRuns(values);
        }

        const compact: CompactRoute = {
            name: route.name,
            refuel_asset: route.refuel_asset,
            source_rank: route.source_rank,
            destination_rank: route.destination_rank,
            tokens,
            overrides,
        };
        if (unlisted.length > 0) compact.unlisted = unlisted;
        if (route.deposit_methods && route.deposit_methods.length > 0) {
            compact.deposit_methods = route.deposit_methods;
        }
        return [compact];
    });
}

export function compactSettings(settings: LayerSwapSettings | null | undefined): MaybeCompressedSettings | null {
    if (!settings?.networks?.length) {
        return null;
    }

    return {
        __compressedSettingsV2: true,
        networks: settings.networks.map(({ tokens, ...network }) => ({ ...network, token_count: tokens?.length ?? 0 })),
        tokenColumns: toTokenColumns(settings.networks.flatMap(network => network.tokens || [])),
        sourceExchanges: settings.sourceExchanges || [],
        sourceRoutes: compactRoutes(settings.sourceRoutes, settings.networks),
        destinationRoutes: compactRoutes(settings.destinationRoutes, settings.networks),
        featureFlags: settings.featureFlags,
    };
}

function isEncodedSettings(settings: MaybeCompressedSettings | null | undefined): settings is EncodedLayerSwapSettings {
    return !!settings && "__encodedSettingsV1" in settings;
}

export function encodeSettingsForSSR(settings: LayerSwapSettings | null | undefined): MaybeCompressedSettings | null {
    const compact = compactSettings(settings);
    if (!compact) {
        return null;
    }

    try {
        const serialized = JSON.stringify(compact);
        if (!serialized) {
            return compact;
        }

        const payload = bytesToBase64(gzipSync(strToU8(serialized), { level: 9, mtime: 0 }));

        return {
            __encodedSettingsV1: true,
            algorithm: "gzip-base64",
            payload,
        };
    } catch {
        return compact;
    }
}

function isCompressedSettings(settings: MaybeCompressedSettings | null | undefined): settings is CompressedLayerSwapSettings {
    return !!settings && "__compressedSettingsV2" in settings;
}

function inflateRoutes(compactRoutes: (CompactRoute | UnlistedRoute)[], networksByName: Map<string, NetworkWithTokens>): NetworkRoute[] {
    return compactRoutes.flatMap(compactRoute => {
        if ("route" in compactRoute) return [compactRoute.route];
        const network = networksByName.get(compactRoute.name);
        if (!network) return [];

        const tokens = compactRoute.tokens.flatMap(([start, count]) =>
            network.tokens.slice(start, start + count).map(token => ({ ...token }))
        );
        for (const field of ROUTE_TOKEN_FIELDS) {
            let index = 0;
            for (const [count, value] of compactRoute.overrides[field] || []) {
                const end = index + count;
                for (; index < end; index++) {
                    if (value !== undefined) Object.assign(tokens[index], { [field]: value });
                }
            }
        }

        for (const [index, token] of compactRoute.unlisted || []) tokens.splice(index, 0, token);

        const route: NetworkRoute = { ...network, tokens };
        if (compactRoute.source_rank !== undefined) route.source_rank = compactRoute.source_rank;
        if (compactRoute.destination_rank !== undefined) route.destination_rank = compactRoute.destination_rank;
        if (compactRoute.refuel_asset !== undefined) route.refuel_asset = compactRoute.refuel_asset;
        if (compactRoute.deposit_methods !== undefined) route.deposit_methods = compactRoute.deposit_methods;
        return [route];
    });
}

export function inflateSettings(settings: MaybeCompressedSettings | null | undefined): LayerSwapSettings | null {
    if (!settings) {
        return null;
    }

    if (isEncodedSettings(settings)) {
        const cached = decodedSettingsCache.get(settings.payload);
        if (cached !== undefined) {
            return cached;
        }

        try {
            const decoded = strFromU8(gunzipSync(base64ToBytes(settings.payload)));
            if (!decoded) {
                decodedSettingsCache.set(settings.payload, null);
                return null;
            }

            const parsed = JSON.parse(decoded) as MaybeCompressedSettings;
            const inflated = inflateSettings(parsed);
            decodedSettingsCache.set(settings.payload, inflated);
            return inflated;
        } catch {
            decodedSettingsCache.set(settings.payload, null);
            return null;
        }
    }

    // Empty settings are unavailable, even when the response itself succeeded.
    // Preserve the null contract used by the bridge's maintenance pages before
    // wallet providers attempt to initialize with an empty chain list.
    if (!settings.networks?.length) {
        return null;
    }

    if (!isCompressedSettings(settings)) {
        if ("__compressedSettingsV1" in settings) return inflateSettings(compactSettings(settings));
        return settings;
    }

    const allTokens = fromTokenColumns(settings.tokenColumns);
    let tokenOffset = 0;
    const networks = settings.networks.map(({ token_count, ...network }) => {
        const tokens = allTokens.slice(tokenOffset, tokenOffset += token_count);
        return { ...network, tokens } as NetworkWithTokens;
    });
    const networksByName = new Map<string, NetworkWithTokens>(networks.map((network) => [network.name, network]));

    return {
        networks,
        sourceExchanges: settings.sourceExchanges || [],
        sourceRoutes: inflateRoutes(settings.sourceRoutes || [], networksByName),
        destinationRoutes: inflateRoutes(settings.destinationRoutes || [], networksByName),
        featureFlags: settings.featureFlags,
    };
}
