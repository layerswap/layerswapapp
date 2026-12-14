import { UserType, useAuthState } from "@/context/auth";
import Link from "next/link";
import { buttonVariants } from "../ui/button";
import { cn } from "@/lib/utils";
import { HugeiconsIcon } from "@hugeicons/react";
import { Loading03Icon } from "@hugeicons/core-free-icons";
import { useSettingsState } from "@/context/settings";

export default function HomePage() {

    const { userType } = useAuthState()
    const { organizations } = useSettingsState()

    return (
        <div className="relative isolate overflow-hidden bg-background">

            <div className='flex flex-col items-center justify-center h-screen'>
                <HugeiconsIcon icon={Loading03Icon} className='animate-spin' />
            </div>
            <section className="space-y-6 pb-8 pt-6 md:pb-12 md:pt-10 lg:py-32">
                <div className="container flex max-w-[64rem] flex-col items-center gap-4 text-center">
                    <Link
                        href={''}
                        className="rounded-2xl bg-muted px-4 py-1.5 text-sm font-medium"
                        target="_blank"
                    >
                        Follow along on Twitter
                    </Link>
                    <h1 className="font-heading text-3xl sm:text-5xl md:text-6xl lg:text-7xl">
                        An example app built using Next.js 13 server components.
                    </h1>
                    <p className="max-w-[42rem] leading-normal text-muted-foreground sm:text-xl sm:leading-8">
                        I&apos;m building a web app with Next.js 13 and open sourcing
                        everything. Follow along as we figure this out together.
                    </p>
                    <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
                        <Link
                            href={
                                userType === UserType.NotAuthenticatedUser ?
                                    { pathname: "/auth" }
                                    :
                                    organizations === undefined ?
                                        '/organizations'
                                        :
                                        { pathname: `/organizations/[organization]`, query: { organization: organizations?.find(o => o.is_default)?.name } }
                            }
                            className={cn(buttonVariants({ size: "lg" }))}
                        >
                            Get Started
                        </Link>
                        <Link
                            href={'https://docs.layerswap.io/introduction'}
                            target="_blank"
                            rel="noreferrer"
                            className={cn(buttonVariants({ variant: "outline", size: "lg" }))}
                        >
                            Docs
                        </Link>
                    </div>
                </div>
            </section>
        </div>
    )
}
