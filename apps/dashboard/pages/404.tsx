import { Icons } from '@/components/icons'
import Layout from '@/components/layout'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useRouter } from 'next/router'

export default function Custom404() {

    const router = useRouter()

    return (
        <Layout>
            <div className="w-full flex flex-col justify-center items-center gap-4 h-[calc(100vh-68px)]">
                <p className="text-2xl">
                    Page not found
                </p>
                <button
                    onClick={() => router.push(`/organizations`)}
                    className={cn(
                        buttonVariants(),
                    )}
                >
                    <Icons.arrowRight className="mr-2 h-4 w-4 rotate-180" />
                    Go home
                </button>
            </div>
        </Layout>
    )
}