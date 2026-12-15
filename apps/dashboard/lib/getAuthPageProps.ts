import { GetServerSidePropsContext } from "next";
import type { PageLayoutProps } from "@/lib/withPageLayout";

const EXPLORER_URL = "https://api.layerswap.io/api/v2/explorer?version=prod&statuses=1&statuses=4"

export type AuthSwap = {
    id: string
    from: string
    to: string
    hashFrom: string
    hashTo: string
    sourceAmount: string
    sourceAsset: string
    destAmount: string
    destAsset: string
    status: "confirmed" | "pending"
}

type ExplorerToken = { symbol: string; display_asset?: string; precision?: number }

type ExplorerTransaction = {
    transaction_hash: string
    amount: number
    type: string
}

type ExplorerSwap = {
    swap: {
        id: string
        source_network: { display_name: string }
        destination_network: { display_name: string }
        source_token: ExplorerToken
        destination_token: ExplorerToken
        requested_amount: number
        status: string
        metadata?: { sequence_number?: number }
        transactions: ExplorerTransaction[]
    }
}

type ExplorerResponse = {
    data?: ExplorerSwap[]
}

export type AuthPageProps = PageLayoutProps & {
    swaps?: AuthSwap[]
}

function truncateHash(hash: string): string {
    if (!hash) return ""
    if (hash.startsWith("0x")) return hash.slice(0, 18)
    return hash.slice(0, 16)
}

function formatAmount(amount: number, precision = 8): string {
    if (!Number.isFinite(amount)) return "0"
    return new Intl.NumberFormat("en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: Math.min(Math.max(precision, 0), 8),
    }).format(amount)
}

function formatId(swap: ExplorerSwap["swap"]): string {
    const seq = swap.metadata?.sequence_number
    if (typeof seq === "number") return String(seq).padStart(6, "0")
    return swap.id.replace(/-/g, "").slice(0, 6).toUpperCase()
}

function mapSwap(item: ExplorerSwap): AuthSwap | null {
    const s = item.swap
    if (!s) return null
    const input = s.transactions.find(t => t.type === "input") ?? s.transactions[0]
    const output = s.transactions.find(t => t.type === "output") ?? s.transactions[1]
    if (!input?.transaction_hash) return null
    return {
        id: formatId(s),
        from: s.source_network.display_name.toUpperCase(),
        to: s.destination_network.display_name.toUpperCase(),
        hashFrom: truncateHash(input.transaction_hash),
        hashTo: truncateHash(output?.transaction_hash ?? ""),
        sourceAmount: formatAmount(input.amount, s.source_token.precision),
        sourceAsset: s.source_token.display_asset || s.source_token.symbol,
        destAmount: formatAmount(output?.amount ?? s.requested_amount, s.destination_token?.precision),
        destAsset: s.destination_token?.display_asset || s.destination_token?.symbol || "",
        status: s.status === "completed" ? "confirmed" : "pending",
    }
}

export async function getServerSideProps(context: GetServerSidePropsContext) {
    context.res.setHeader(
        'Cache-Control',
        's-maxage=30, stale-while-revalidate=60'
    )

    let swaps: AuthSwap[] = []
    try {
        const res = await fetch(EXPLORER_URL, { headers: { 'accept': 'application/json' } })
        if (res.ok) {
            const json: ExplorerResponse = await res.json()
            swaps = (json.data ?? [])
                .map(mapSwap)
                .filter((s): s is AuthSwap => s !== null)
                .slice(0, 12)
        }
    } catch (e) {
        console.error('Failed to fetch explorer swaps', e)
    }

    return { props: { swaps } }
}
