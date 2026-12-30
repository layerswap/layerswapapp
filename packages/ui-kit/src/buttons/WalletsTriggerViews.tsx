import { useTranslation } from "../lib/localization"
import { forwardRef, type ButtonHTMLAttributes } from "react"
import clsx from "clsx"
import type { Wallet } from "@layerswap/widget-types"
import WalletIcon from "../icons/WalletIcon"
import WalletIconView from "../wallet-modal/WalletIconView"
import { WalletsIcons } from "../wallet-modal/WalletsIcons"

/** The "Connect a wallet" call to action, rendered inside a button. */
export function ConnectWalletCtaView({ inlineIcon = false }: { inlineIcon?: boolean }) {
    const t = useTranslation()
    return (
        <div className="active:animate-press-down border border-primary disabled:border-primary-900 items-center gap-2 disabled:text-primary/40 disabled:bg-primary-900 disabled:cursor-not-allowed relative w-full flex justify-center font-semibold rounded-xl transform hover:brightness-125 transition duration-200 ease-in-out py-3 md:px-3 bg-primary/20 border-none text-primary! px-4!">
            <span className={inlineIcon ? "shrink-0" : "absolute left-0 inset-y-0 flex items-center pl-3"}>
                <WalletIcon className="h-6 w-6" strokeWidth="2" />
            </span>
            <span>{t("Connect a wallet")}</span>
        </div>
    )
}

type ConnectedWalletsTriggerViewProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
    wallets: Wallet[]
    /** Display label for the first wallet's address. */
    label?: string
    inlineIcon?: boolean
}

/**
 * Opens the connected wallets: one wallet's label, or "Connected wallets" with
 * their icons. Forwards its ref and props so it can be a Radix `asChild` trigger.
 */
export const ConnectedWalletsTriggerView = forwardRef<HTMLButtonElement, ConnectedWalletsTriggerViewProps>(function ConnectedWalletsTriggerView({ wallets, label, inlineIcon, ...buttonProps }, ref) {
    const t = useTranslation()
    const wallet = wallets[0]
    return (
        <button ref={ref} {...buttonProps} type="button" className={clsx(
            "py-3 px-4 bg-secondary-500 flex items-center w-full rounded-xl disabled:text-secondary-text/40 disabled:bg-primary-900 disabled:cursor-not-allowed relative font-semibold transform border border-secondary-500 hover:bg-secondary-400 transition duration-200 ease-in-out outline-hidden",
            inlineIcon ? "gap-2" : "space-x-1",
        )}>
            {
                wallets.length === 1 ?
                    <div className="flex gap-4 items-start text-primary-text">
                        <WalletIconView wallet={wallet} className='h-5 w-5' size={20} />
                        {!wallet.isLoading && wallet.address && label && (
                            <p className="truncate min-w-0 max-w-[220px]">{label}</p>
                        )}
                    </div>
                    :
                    <>
                        <div className="flex justify-center w-full">
                            {t("Connected wallets")}
                        </div>
                        <div className={inlineIcon ? "order-first shrink-0" : "place-items-end absolute left-2.5"}>
                            <WalletsIcons wallets={wallets} />
                        </div>
                    </>
            }
        </button>
    )
})
