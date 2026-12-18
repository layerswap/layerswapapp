import { motion, useCycle } from "framer-motion"
import { ArrowUpDown, ChevronDown } from "lucide-react"
import { useEffect, useMemo, useRef, useState } from "react"
import type { PreviewRoute, PreviewToken } from "@/lib/getSettings"
import { useSettingsState } from "@/context/settings"
import NumberFlow from "@number-flow/react";
import clsx from "clsx"
import { ImageWithFallback } from "./ImageWithFallback"

const Widget = ({ className }: { className?: string }) => {

    const { sourceRoutes, destinationRoutes } = useSettingsState()

    const ref = useRef(null)

    const [selection, setSelection] = useState(() => {
        const randomSource = sourceRoutes[10] || sourceRoutes[0]
        const preferredDestination = destinationRoutes[6] || destinationRoutes[0]
        const randomDestination = preferredDestination?.name !== randomSource?.name
            ? preferredDestination
            : destinationRoutes.find(route => route.name !== randomSource?.name) || preferredDestination

        return {
            randomSource,
            randomSourceToken: randomSource?.tokens?.[0] || null,
            randomDestination,
            randomDestinationToken: randomDestination?.tokens?.[0] || null
        }
    })
    const { randomSource, randomSourceToken, randomDestination, randomDestinationToken } = selection

    const [sourceAmount, setSourceAmount] = useState<number>(0)
    const [destinationAmount, setDestinationAmount] = useState<number>(0)

    const calculateSourceAmount = (tokenPriceInUsd: number): number => {
        if (!tokenPriceInUsd || tokenPriceInUsd <= 0) return 0

        const targetUsdValue = Math.random() * 999 + 1 // Random USD value between 1-1000
        const amount = targetUsdValue / tokenPriceInUsd

        return Math.round(amount * 1000) / 1000 // Round to 3 decimal places
    }

    const calculateDestinationAmount = (sourceTokenPrice: number, sourceAmount: number, destinationTokenPrice: number): number => {
        if (!sourceTokenPrice || !destinationTokenPrice || sourceTokenPrice <= 0 || destinationTokenPrice <= 0) return 0

        const sourceUsdValue = sourceAmount * sourceTokenPrice
        const destinationUsdValue = sourceUsdValue - 0.1 // Subtract $0.10 fee
        const destinationAmount = destinationUsdValue / destinationTokenPrice

        return Math.round(destinationAmount * 1000) / 1000 // Round to 3 decimal places
    }

    useEffect(() => {
        const interval = setInterval(() => {
            setSelection(current => {
                const candidates = sourceRoutes.filter(route => route.name !== current.randomDestination?.name)
                const randomSource = candidates[Math.floor(Math.random() * candidates.length)]
                if (!randomSource) return current

                const randomSourceToken = randomSource.tokens[Math.floor(Math.random() * randomSource.tokens.length)] || null
                return { ...current, randomSource, randomSourceToken }
            })
        }, 3200);

        return () => clearInterval(interval);
    }, [sourceRoutes]);

    useEffect(() => {
        const interval = setInterval(() => {
            setSelection(current => {
                const candidates = destinationRoutes.filter(route => route.name !== current.randomSource?.name)
                const randomDestination = candidates[Math.floor(Math.random() * candidates.length)]
                if (!randomDestination) return current

                const randomDestinationToken = randomDestination.tokens[Math.floor(Math.random() * randomDestination.tokens.length)] || null
                return { ...current, randomDestination, randomDestinationToken }
            })
        }, 4500);

        return () => clearInterval(interval);
    }, [destinationRoutes]);

    useEffect(() => {
        if (randomSourceToken) {
            const newSourceAmount = calculateSourceAmount(randomSourceToken.price_in_usd)
            setSourceAmount(newSourceAmount)
            if (randomDestinationToken) {
                setDestinationAmount(calculateDestinationAmount(randomSourceToken.price_in_usd, newSourceAmount, randomDestinationToken.price_in_usd))
            }
        }
    }, [randomSourceToken, randomDestinationToken])

    const [animate, cycle] = useCycle(
        { rotate: 0 },
        { rotate: 180 }
    );

    if (!randomSource || !randomSourceToken || !randomDestination || !randomDestinationToken) return null

    return (
        <motion.div
            ref={ref}
            initial={{ opacity: 0, scale: 0.5 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{
                duration: 0.8,
                delay: 0.3,
                ease: [0, 0.71, 0.2, 1.01]
            }}
            className="relative overflow-hidden">
            <div className="mx-auto max-w-xl relative p-px">
                <div className={`rounded-3xl w-full sm:overflow-hidden relative flex flex-col gap-2 max-w-[450px] mx-auto lg:mx-0 lg:w-[700px] ${className}`}>
                    <RoutePicker randomRoute={randomSource} direction="from" randomToken={randomSourceToken} amount={sourceAmount} />
                    <button
                        type="button"
                        aria-label="Reverse the source and destination"
                        className="hover:text-primary absolute right-[calc(50%-16px)] top-[145px] rounded-lg disabled:cursor-not-allowed disabled:text-secondary-text duration-200 transition disabled:pointer-events-none">
                        <motion.div
                            animate={animate}
                            transition={{ duration: 0.3 }}
                            onTap={() => cycle()}
                        >
                            <ArrowUpDown className={"w-7 h-auto p-1 bg-secondary-300 text-secondary-text rounded-lg disabled:opacity-30"} />
                        </motion.div>
                    </button>
                    <RoutePicker randomRoute={randomDestination} randomToken={randomDestinationToken} direction="to" amount={destinationAmount} />
                </div>
            </div>
        </motion.div>
    )
}

type RoutePickerProps = {
    randomRoute: PreviewRoute
    randomToken: PreviewToken
    direction: 'from' | 'to'
    amount: number
}

const RoutePicker = ({ randomRoute, randomToken, direction, amount }: RoutePickerProps) => {
    const amountInUsd = useMemo(() => {
        if (!randomToken || !amount || amount <= 0) return 0
        return amount * (randomToken?.price_in_usd || 0)
    }, [randomToken, amount])

    return <div className={clsx('flex flex-col w-full rounded-2xl pt-4 pb-3.5 px-4 space-y-8 group',
        {
            "bg-secondary-500": direction == 'from',
            "bg-gradient-to-b from-secondary-500 to-transparent": direction == 'to'
        }
    )}>
        <div className="flex w-full justify-between items-center text-secondary-text">
            <label className='text-base font-normal'>
                {direction == 'from' ? 'Send from' : 'Receive at'}
            </label>
            <div className="inline-flex items-center gap-1">
                <p>
                    0x0123...abcd
                </p>
                <ChevronDown className="h-4 w-4" />
            </div>
        </div>
        <div className="flex items-start w-full justify-between">
            <div className="space-y-0.5 min-w-0 max-w-1/2 overflow-x-clip sm:max-w-none sm:overflow-x-visible">
                <p className="text-[28px] h-12">
                    <NumberFlow value={amount || 0} trend={0} format={{ maximumFractionDigits: randomToken?.decimals || 2 }} />
                </p>
                <p className="text-secondary-text text-base h-5">
                    <NumberFlow value={amountInUsd} format={{ style: 'currency', currency: 'USD', maximumFractionDigits: amount ? 2 : 0 }} trend={0} />
                </p>
            </div>
            <div className='flex items-center gap-3 mt-1 p-2 bg-secondary-300 rounded-xl shadow-'>
                <motion.div
                    className="mt-1 shrink-0"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5 }}
                >
                    <div className="inline-flex items-center relative shrink-0">
                        <ImageWithFallback
                            src={randomToken.logo}
                            alt="Token Logo"
                            height="24"
                            width="24"
                            loading="eager"
                            className="rounded-full object-contain"
                        />
                        <ImageWithFallback
                            src={randomRoute.logo}
                            alt="Network Logo"
                            height="12"
                            width="12"
                            loading="eager"
                            className="h-3.5 w-3.5 absolute left-3.5 top-3.5 object-contain rounded border-1 border-secondary-300"
                        />
                    </div>
                </motion.div>
                <div>
                    <motion.p
                        className='text-base leading-5 truncate max-w-[120px] sm:max-w-xs'
                        variants={sentence}
                        initial='hidden'
                        animate='visible'
                        key={randomToken.symbol + randomRoute.name}
                    >
                        {randomToken.symbol.split("").map((char, index) => {
                            return (
                                <motion.span key={char + "-" + index} variants={letter}>
                                    {char}
                                </motion.span>
                            )
                        })}
                    </motion.p>
                    <motion.p
                        className='text-sm leading-4 text-secondary-text whitespace-nowrap'
                        variants={sentence}
                        initial='hidden'
                        animate='visible'
                        key={randomRoute.name}
                    >
                        {randomRoute.display_name.split("").map((char, index, chars) => {
                            const long = chars.length > 8
                            return (
                                <motion.span key={char + "-" + index} variants={letter} className={long && index > 7 ? 'hidden sm:inline' : undefined}>
                                    {long && index === 7 ? <><span className="sm:hidden">…</span><span className="hidden sm:inline">{char}</span></> : char}
                                </motion.span>
                            )
                        })}
                    </motion.p>
                </div>
                <ChevronDown className="h-4 w-4 text-secondary-text " />
            </div>
        </div>
    </div>
}

const sentence = {
    hidden: { opacity: 1 },
    visible: {
        opacity: 1,
        transition: {
            delay: 0.5,
            staggerChildren: 0.08
        }
    }
}

const letter = {
    hidden: { opacity: 0, y: 50 },
    visible: {
        opacity: 1,
        y: 0
    }
}

export default Widget
