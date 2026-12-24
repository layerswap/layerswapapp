import dynamic from "next/dynamic"
import { LoadingFallback } from "@/components/ui/loading-fallback"
import { withPageLayout } from "@/lib/withPageLayout"

const EarningsPage = dynamic(() => import("@/components/earnings/earnings-page"), {
    ssr: false,
    loading: () => <LoadingFallback isLoading />,
})

export default withPageLayout(EarningsPage, { componentLayout: true })
