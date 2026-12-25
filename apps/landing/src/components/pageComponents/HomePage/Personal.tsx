import Widget from "../WidgetAnimated"
import LaunchAppButton from "../LaunchAppButton"
import Link from "next/link"
import { useRouter } from "next/router"
import { useSettingsState } from "@/context/settings"

const Personal = () => {
    const router = useRouter()
    const { networkCount } = useSettingsState()

    return (
        <main className="relative isolate flex flex-col justify-center py-12 sm:py-20 lg:min-h-[calc(100svh-57px)] lg:items-center overflow-hidden bg-linear-to-b from-secondary-900 to-secondary-500">
            <div className="mx-auto max-w-6xl px-6 lg:px-8">
                <div className=" sm:text-center">
                    <h1 className="hero-rise [--rise-delay:300ms] mx-auto max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-5xl xl:text-6xl 2xl:text-7xl">
                        <span className="underline decoration-primary">Swap</span> & <span className="underline decoration-primary">Bridge</span>
                    </h1>
                    <h1 className="hero-rise [--rise-delay:200ms] mx-auto max-w-4xl mt-2 text-3xl font-bold tracking-tight text-white sm:text-5xl xl:text-6xl 2xl:text-7xl">
                        Across Chains
                    </h1>

                    <p className="hero-rise [--rise-delay:350ms] mt-3 xl:mt-4 2xl:mt-6 text-base xl:text-xl max-w-lg sm:mx-auto leading-6 2xl:leading-8 text-secondary-text">
                        <span>Swap any token across</span> <span>{networkCount}</span> <span>chains</span>
                    </p>
                    <div className="hero-rise [--rise-delay:500ms] mt-6 flex justify-start gap-5 items-center sm:justify-center">
                        <LaunchAppButton />
                        <Link
                            target="_blank"
                            href="https://docs.layerswap.io/home"
                            data-telemetry-action="learn_more"
                            className="hover:opacity-70 transition-all font-semibold duration-200"
                        >
                            Read the docs
                        </Link>
                    </div>
                </div>
            </div>
            <div className="relative pt-10 overflow-hidden z-40 group">
                <div data-telemetry-action="widget_preview" onClick={() => router.push('/app')} className="mx-auto group-hover:cursor-pointer px-6">
                    <Widget className="duration-200 transition-all" />
                </div>
            </div>
        </main>
    )
}

export default Personal
