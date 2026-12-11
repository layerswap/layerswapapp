import { HugeiconsIcon } from "@hugeicons/react"
import { Loading03Icon } from "@hugeicons/core-free-icons"
import { cn } from "@/lib/utils"

interface LoadingFallbackProps {
    isLoading: boolean
    children?: React.ReactNode
    className?: string
}

export function LoadingFallback({ isLoading, children, className }: LoadingFallbackProps) {
    if (isLoading) {
        return (
            <div className={cn("flex flex-col justify-center items-center w-full h-[70vh]", className)}>
                <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
            </div>
        )
    }
    return <>{children}</>
}
