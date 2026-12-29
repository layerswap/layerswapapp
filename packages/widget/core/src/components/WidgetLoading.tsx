import { MenuIcon } from "lucide-react";
import { ThemeStyle, WalletIcon, WidgetFrame, WidgetHeaderView } from "@layerswap/ui-kit/internal";
import AppSettings from "../lib/AppSettings";
import { PoweredByFooter } from "./Widget/Footer";
import clsx from "clsx";

function LoadingHeader() {
    const { header, enableWideVersion } = AppSettings.ThemeData ?? {}
    const tabs = !header?.hideTabs && (
        <div className={clsx("flex h-full items-center gap-2 rounded-lg bg-secondary-500 p-1.5", {
            "sm:hidden": enableWideVersion,
            "sm:h-9 sm:*:size-6": enableWideVersion === false,
        })}>
            <div className="size-7 rounded-md bg-secondary-300" />
            <div className="size-7 rounded-md bg-secondary-300" />
            <div className="size-7 rounded-md bg-secondary-300" />
        </div>
    )

    return (
        <WidgetHeaderView
            start={!enableWideVersion && tabs}
            end={<>
                {!header?.hideWallets && (
                    <div className="p-1.5 max-sm:p-2">
                        <WalletIcon className="size-6" />
                    </div>
                )}
                {enableWideVersion && tabs}
                {!header?.hideMenu && (
                    <div className="p-1.5 max-sm:p-2">
                        <MenuIcon className="size-6" />
                    </div>
                )}
            </>}
        />
    )
}

function LoadingCard() {
    return (
        <div className="flex h-[156px] w-full justify-end rounded-2xl bg-secondary-500 px-4 pt-[71px] animate-pulse">
            <div className="h-12 w-40 rounded-2xl bg-secondary-300" />
        </div>
    )
}

export function WidgetLoading() {
    const theme = AppSettings.ThemeData

    return (
        <>
            <ThemeStyle theme={theme} />
            <div className="layerswap-styles relative mx-auto w-full sm:max-w-[472px] text-secondary-500">
                {theme?.enableWideVersion && (
                    <div className="absolute right-full top-24 h-22 w-12 rounded-l-xl bg-secondary-400 animate-pulse" />
                )}
                <WidgetFrame
                    id="widget-loading"
                    enableWideVersion={theme?.enableWideVersion}
                    backgroundStyle={theme?.cardBackgroundStyle}
                    fitHeight
                    header={<LoadingHeader />}
                >
                    <div className={clsx("flex w-full flex-col gap-2", { "max-sm:pb-3": !theme?.enablePortal })}>
                        <div className="relative flex w-full flex-col gap-2">
                            <LoadingCard />
                            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-lg size-7 bg-secondary-400 animate-pulse" />
                            <LoadingCard />
                        </div>
                        <div className="w-full h-12 bg-primary animate-pulse rounded-xl" />
                        {!theme?.hidePoweredBy && (
                            <PoweredByFooter className={clsx({ 'mt-3 sm:!mb-0': theme?.enablePortal })} />
                        )}
                    </div>
                </WidgetFrame>
            </div>
        </>
    )
}
