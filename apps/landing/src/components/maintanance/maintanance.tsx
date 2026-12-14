import { IntercomProvider } from "react-use-intercom"
import TwitterLogo from "../icons/TwitterLogo"
import AppWrapper from "../pageComponents/AppWrapper"
import LayerswapLogo from "../pageComponents/LayerswapLogo"

function Comp() {
    return (
        <div className="flex items-center justify-center h-[80svh] px-4">
            <div className="flex flex-col items-center text-center max-w-md w-full space-y-8">
                <LayerswapLogo className="h-10 w-auto text-primary-logoColor fill-primary-text" />
                <div className="space-y-3">
                    <div className="inline-flex items-center gap-2 rounded-full bg-secondary-500 px-4 py-1.5">
                        <span className="relative flex h-2.5 w-2.5">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-500 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-primary-500" />
                        </span>
                        <span className="text-sm font-medium text-secondary-text">Maintenance in progress</span>
                    </div>
                    <h1 className="text-3xl font-bold text-primary-text tracking-tight">We'll be back soon!</h1>
                    <p className="text-secondary-text text-base leading-relaxed">We're upgrading our systems and infrastructure to give you the best experience yet.</p>
                </div>
                <a href="https://twitter.com/layerswap" target="_blank" rel="noreferrer" className="relative flex min-h-12 w-full max-w-xs items-center justify-center rounded-xl bg-primary-500 px-3 py-3 font-medium text-primary-buttonTextColor transition duration-200 ease-in-out hover:brightness-125"><TwitterLogo className="absolute left-3 h-5 w-5" />Follow for updates</a>
            </div>
        </div>
    )
}

const MaintananceContent = ({ withThemeWrapper = true }: { withThemeWrapper?: boolean }) => {
    return <IntercomProvider appId="h5zisg78" autoBoot>{withThemeWrapper ? <AppWrapper hideHeader><Comp /></AppWrapper> : <Comp />}</IntercomProvider>
}
export default MaintananceContent
