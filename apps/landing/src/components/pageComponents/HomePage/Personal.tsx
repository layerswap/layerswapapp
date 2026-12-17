import { motion } from "framer-motion"
import Widget from "../WidgetAnimated"
import { ChevronRight } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/router"
import { useSettingsState } from "@/context/settings"


const Personal = () => {
    const router = useRouter()
    const { networks } = useSettingsState()

    return (
        <main className="relative isolate flex flex-col justify-center py-12 sm:py-20 lg:min-h-[calc(100svh-88px)] lg:items-center overflow-hidden bg-linear-to-b from-secondary-900 to-secondary-500">
            <div className="mx-auto max-w-6xl px-6 lg:px-8">
                <div className=" sm:text-center">
                    <motion.h1
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1, transition: { duration: 0.6, delay: 0.3 } }}
                        exit={{ y: -10, opacity: 0 }}
                        className="mx-auto max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-5xl xl:text-6xl 2xl:text-7xl">
                        <span className="underline decoration-primary">Swap</span> & <span className="underline decoration-primary">Bridge</span>
                    </motion.h1>
                    <motion.h1
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1, transition: { duration: 0.6, delay: 0.2 } }}
                        exit={{ y: -10, opacity: 0 }}
                        className="mx-auto max-w-4xl mt-2 text-3xl font-bold tracking-tight text-white sm:text-5xl xl:text-6xl 2xl:text-7xl">
                        Across Chains
                    </motion.h1>

                    <motion.p
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1, transition: { duration: 0.6, delay: 0.35 } }}
                        exit={{ y: -10, opacity: 0 }}
                        className="mt-3 xl:mt-4 2xl:mt-6 text-base xl:text-xl max-w-lg sm:mx-auto leading-6 2xl:leading-8 text-secondary-text">
                        <span>Swap any token across</span> <span>{networks.length}</span> <span>chains</span>
                    </motion.p>
                    <motion.div
                        initial={{ y: 10, opacity: 0 }}
                        animate={{ y: 0, opacity: 1, transition: { duration: 0.6, delay: 0.5 } }}
                        exit={{ y: -10, opacity: 0 }}
                        className="mt-6 flex justify-start gap-5 items-center sm:justify-center">
                        <Link
                            id="hero-launch-app"
                            href="/app"
                            data-telemetry-action="launch_app"
                            className="relative group overflow-hidden px-4 w-fit h-11 font-semibold rounded-xl flex space-x-1 items-center bg-primary hover:shadow-lg hover:shadow-primary-700/50 active:scale-90 transition duration-200 plausible-event-name=App+Launched"
                        >
                            <span >
                                Launch App
                            </span>
                            <div className="flex items-center -space-x-3 translate-x-3">
                                <div className="w-2.5 h-0.5 rounded-full bg-white origin-left scale-x-0 transition duration-300 group-hover:scale-x-100"></div>
                                <ChevronRight className="h-5 w-5 stroke-white -translate-x-2 transition duration-300 group-hover:translate-x-0" />
                            </div>
                        </Link>
                        <Link
                            target="_blank"
                            href="https://docs.layerswap.io/home"
                            data-telemetry-action="learn_more"
                            className="hover:opacity-70 transition-all font-semibold duration-200"
                        >
                            Learn more
                        </Link>
                    </motion.div>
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