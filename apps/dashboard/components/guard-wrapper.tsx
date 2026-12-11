import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { Icons } from "@/components/icons"
import { useRouter } from "next/router"

interface GuardWrapperProps {
    resource: unknown
    resourceName: string
    backPath: string
    children: React.ReactNode
}

export function GuardWrapper({ resource, resourceName, backPath, children }: GuardWrapperProps) {
    const router = useRouter()

    if (!resource) {
        return (
            <div className="h-full w-full flex flex-col justify-center items-center gap-2">
                <p className="text-xl">{resourceName} not found</p>
                <button
                    onClick={() => router.push(backPath)}
                    className={cn(buttonVariants())}
                >
                    <Icons.arrowRight className="mr-2 h-4 w-4 rotate-180" />
                    Go back
                </button>
            </div>
        )
    }

    return <>{children}</>
}
