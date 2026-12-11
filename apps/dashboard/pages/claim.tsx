import dynamic from "next/dynamic"
import { ClaimLoading } from "@/components/claim/claim-shell"

// Keep wallet providers and browser-only storage out of the dashboard bundle and SSR.
const ClaimPage = dynamic(() => import("@/components/claim/claim-page"), { ssr: false, loading: ClaimLoading })

export default ClaimPage
