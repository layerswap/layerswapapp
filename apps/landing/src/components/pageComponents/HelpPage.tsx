import { CircleHelp, MessageSquareText, SearchIcon } from "lucide-react"
import LayerswapLogo from "./LayerswapLogo"
import { useEffect, useState } from "react"
import { useRouter } from "next/router"
import { useIntercom } from "react-use-intercom"
import Link from "next/link"

const HelpPage = () => {
    const { showMessages, showSpace, update, showNewMessage } = useIntercom()
    const router = useRouter()
    const updateWithProps = () => update({ customAttributes: { appName: router.query.appName?.toString(), depositAddress: router.query.depositAddress?.toString() } });

    useEffect(() => {
        updateWithProps()
    }, [router.query])

    const handleSupportWidgetOpen = () => {
        updateWithProps()
        if (router.query.appName && router.query.depositAddress) {
            showNewMessage(`Hi. I have an issue with a deposit. I'm using ${router.query.appName?.toString()} and my deposit address is ${router.query.depositAddress?.toString()}.`)
            return
        }
        showMessages();
    }
    return (
        <div className='flex flex-col items-center w-full space-y-3 md:space-y-8'>
            <div className='mt-3 md:mt-12 md:mb-8 mx-auto px-4 overflow-hidden'>
                <Link href={'/'} className="flex justify-center">
                    <LayerswapLogo className='h-8 md:h-11 w-auto text-primary-logoColor fill-primary-text cursor-pointer' />
                </Link>
            </div>
            <div className={`p-6 bg-secondary-700 md:shadow-card rounded-3xl w-full sm:overflow-hidden h-fit relative max-w-[500px] space-y-6`}>
                <div className="space-y-3">
                    <h1 className='text-2xl md:text-3xl font-semibold text-primary-text'>
                        Welcome to Layerswap Help
                    </h1>
                    <p className='text-secondary-text'>
                        Layerswap help resources all in one place — FAQ, transaction history search, and contact details.
                    </p>
                </div>
                <div className={`w-full flex flex-col gap-4 text-primary-text h-full`}>
                    <div className='grid grid-cols-2 gap-4'>
                        <div className='p-4 md:p-6 bg-secondary-500 rounded-2xl flex flex-col justify-between gap-6'>
                            <p className='text-sm'>
                                Got a question? Our support team is just a click away
                            </p>
                            <button className='py-2 w-full bg-primary-500 hover:bg-primary-400 rounded-lg font-medium inline-flex items-center gap-1 justify-center text-white' onClick={handleSupportWidgetOpen}>
                                <MessageSquareText className='h-5 w-5' />
                                <span className=''>Contact Us</span>
                            </button>
                        </div>
                        <div className='p-4 md:p-6 bg-secondary-500 rounded-2xl flex flex-col gap-6 justify-between'>
                            <p className='text-sm'>
                                Find answers to the questions we get asked the most
                            </p>
                            <button onClick={() => showSpace('help')} type='button' className='py-2 w-full text-primary-text bg-secondary-300 rounded-lg inline-flex items-center justify-center font-medium gap-1'>
                                <CircleHelp className='w-5 h-5' />
                                <span>FAQ</span>
                            </button>
                        </div>
                    </div>

                    <div className='col-span-2 p-4 md:p-6 bg-secondary-500 rounded-2xl space-y-3'>
                        <p className='text-primary-text text-sm'>
                            Check the status of your transactions by searching on the Layerswap explorer.
                        </p>
                        <Search />
                    </div>
                </div>
            </div>
        </div>
    )
}

const Search = () => {
    const [searchParam, setSearchParam] = useState('');
    const router = useRouter();

    const handleKeyDown = (event: any) => {
        if (event.key === 'Enter') {
            handleSearch()
        }
    }

    function getLastPart(url: string) {
        const parts = url.split('/');
        return parts.at(-1);
    }

    const handleSearch = () => {
        const url = getLastPart(searchParam)
        router.push(`https://www.layerswap.io/explorer/${encodeURIComponent(url || '')}`)
    }

    return (
        <div className="w-full">
            <div className="relative flex items-center bg-secondary-300 rounded-lg">
                <input
                    type="text"
                    name="searchParam"
                    id="searchParam"
                    value={searchParam}
                    onChange={(v) => setSearchParam(v.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Search by Address / Source Tx / Destination Tx"
                    className="block w-full rounded-lg h-14 py-3 pl-3 pr-4 text-xs md:text-sm border-2 border-transparent placeholder:md:text-sm placeholder:leading-3 focus:border-transparent focus:ring-0 duration-200 transition-all outline-none text-primary-text bg-secondary-300 shadow-sm placeholder:text-primary-text "
                />
                {
                    searchParam &&
                    <div className="flex p-2">
                        <button
                            onClick={handleSearch}
                            className="inline-flex items-center rounded-lg bg-primary-500 shadow-lg p-2 hover:brightness-125 hover:text-primary-text active:scale-90 duration-200 transition-all font-sans text-xs text-white"
                        >
                            <SearchIcon className="h-5 w-5" />
                        </button>
                    </div>
                }
            </div>
        </div>
    )
}

export default HelpPage