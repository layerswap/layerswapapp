import { FC, useCallback, useRef, useState } from "react";
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "../ui/SelectPrimitive"
import { Switch } from "@headlessui/react";
import { cn } from "@/lib/utils";
import { LayerswapSettings } from "@/models/LayerswapSettings";
import Image from 'next/image'
import { LayerswapAppSettings } from "@/models/LayerswapAppSettings";

const LAYERSWAP_APP_URL = "https://layerswap.io/app/"

type Props = {
    settings: LayerswapSettings,
}

const Integration: FC<Props> = ({ settings }) => {
    const [widgetURL, setWidgetURL] = useState(`${LAYERSWAP_APP_URL}?from=none`)
    const [widgetURLDisplay, setWidgetURLDisplay] = useState(`${LAYERSWAP_APP_URL}`)

    const iFrameRef = useRef<HTMLIFrameElement>(null);
    const [iframeLoading, setIframeLoading] = useState<boolean>(true);
    const [iframeKey, setIframeKey] = useState<number>(0);

    const handleChanges = (data: QueryParams) => {
        setWidgetURL(v => {
            setIframeLoading(true)
            const filledQueryParams: any = {}
            for (const [key, value] of Object.entries(data)) {
                if (value) {
                    filledQueryParams[key] = value
                }
            }
            const queryString = new URLSearchParams(filledQueryParams);
            return `${LAYERSWAP_APP_URL}?${queryString}`;
        })
        setWidgetURLDisplay(v => {
            setIframeLoading(true)
            const filledQueryParams: any = {}
            for (const [key, value] of Object.entries(data)) {
                if (value && value != 'none') {
                    filledQueryParams[key] = value
                }
            }
            const queryString = new URLSearchParams(filledQueryParams);
            return `${LAYERSWAP_APP_URL}?${queryString}`;
        })
    }

    const reloadWidget = () => {
        setIframeLoading(true)
        setIframeKey(v => ++v)
    }

    return (
        <div className="space-x-2 flex content-center items-top justify-center flex-row mx-auto sm:px-6">
            <Controlls settings={settings} onChange={handleChanges} widgetURL={widgetURLDisplay} />
            <div className={`hidden  sm:flex flex-col w-full text-white  ring-white/10 max-w-md overflow-hidden`}>
                {
                    iframeLoading && <Skeleton />
                }
                {
                    // !iframeLoading &&
                    // <button onClick={reloadWidget}>Reload</button>
                }
                {/* border-2 border-[#f7208b]    */}
                <div className="w-full sm:flex flex-col container">
                    <iframe className={cn(iframeLoading ? 'hidden' : '', 'h-[700px]')}
                        onLoad={() => setIframeLoading(false)}
                        ref={iFrameRef}
                        name="layerswap"
                        src={`${widgetURL}`}
                        key={iframeKey}
                        title="Layerswap" />
                </div>
            </div>
        </div>
    )
}


type ControllsProps = {
    onChange: (q: QueryParams) => void,
    widgetURL: string,
    settings: LayerswapSettings
}
const Controlls: FC<ControllsProps> = ({ onChange, widgetURL, settings }) => {
    const [queryParams, setQueryParams] = useState<QueryParams>({ from: "none", to: "none", fromAsset: "none", toAsset: 'none' })

    let appSettings = new LayerswapAppSettings(settings)
    const { sourceExchanges: exchanges, sourceRoutes, destinationRoutes } = appSettings

    const availableSourceLayers = sourceRoutes
    const availableSourceExchanges = exchanges?.some(e => e.name === queryParams.to) ? null : exchanges

    const availableDestinationLayers = destinationRoutes
    const availableDestinationExchanges = exchanges?.some(e => e.name === queryParams.from) ? null : exchanges

    const selectedSource = availableSourceLayers?.find(l => l.name === queryParams.from) || availableSourceExchanges?.find(e => e.name === queryParams.from)
    const sourceTokens = availableSourceLayers?.find(l => l.name === queryParams.from)?.tokens //|| availableSourceExchanges?.find(e => e.name === queryParams.from)?.token_groups
    const selectedDestination = availableDestinationLayers?.find(l => l.name === queryParams.to) || availableDestinationExchanges?.find(e => e.name === queryParams.to)
    const destinationTokens = availableDestinationLayers?.find(l => l.name === queryParams.to)?.tokens //|| availableDestinationExchanges?.find(e => e.name === queryParams.to)?.token_groups

    const handleFieldChange = useCallback((field: keyof QueryParams, value: any) => {
        setQueryParams(data => {
            const res = { ...data, [field]: value }
            if (field === "from" && !value || value === "none") {
                res.hideFrom = undefined;
                res.lockFrom = undefined;
            }
            if (field === "to" && !value || value === "none") {
                res.hideTo = undefined;
                res.lockTo = undefined;
            }
            if (field === "fromAsset" && !value || value === "none") {
                res.lockFromAsset = undefined;
            }
            if (field === "toAsset" && !value || value === "none") {
                res.lockToAsset = undefined;

            }
            onChange(res)
            return res
        })
    }, [])

    return <div className="overflow-hidden ring-white/10 shadow-xl max-w-md border border-white/10 ">
        <div className='p-6 ring-1 bg-gitbook-800'>
            <div className='space-y-4'>
                <div className="flex items-center justify-between gap-x-4">
                    <h3 className="text-xl font-semibold leading-8 text-white">
                        Widget URL
                    </h3>
                </div>
                <div className="md:w-[370px] break-words rounded-sm grow bg-secondary-600 border py-2 px-3 border-secondary-500">
                    {widgetURL}
                </div>
            </div>
        </div>
        <div className='max-h-[570px] styled-scroll relative overflow-y-scroll ring-1 ring-white/10 shadow-xl border border-white/10 bg-gitbook-800 px-6 py-4'>
            <div className='space-y-4' >
                <div className="flex items-center justify-between gap-x-4">
                    <h3 className="text-xl font-semibold leading-8 text-white">
                        Customize the widget
                    </h3>
                </div>
                <div className='space-y-2 flex flex-col gap-1 p-3 bg-secondary-700/70 rounded-xl'>
                    <label className='text-lg text-primary-text font-semibold'>
                        Predefined Source
                    </label>
                    <Select value={queryParams.from ? queryParams.from : undefined} onValueChange={v => handleFieldChange("from", v)}>
                        <SelectTrigger id="from" aria-label="source" className="w-full text-lg  cursor-pointer">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <div className='divide-y divide-secondary-400'>
                                <SelectItem key="none" value={"none"}>
                                    <div className='flex gap-2 items-center text-primary-text/50'>
                                        <span>None</span>
                                    </div>
                                </SelectItem>
                                {
                                    availableSourceExchanges !== null &&
                                    <SelectGroup>
                                        <SelectLabel>Exchanges</SelectLabel>
                                        {
                                            availableSourceExchanges?.map(cex => (
                                                <SelectItem key={cex.name} value={cex.name}>
                                                    <div className='flex gap-2 items-center'>
                                                        <Image
                                                            className='rounded-md h-6 w-6'
                                                            alt={cex.display_name}
                                                            src={`${cex?.logo}`}
                                                            height="40"
                                                            width="40"
                                                            loading="eager"
                                                        />
                                                        <span>{cex.display_name}</span>
                                                    </div>
                                                </SelectItem>
                                            ))
                                        }
                                    </SelectGroup>
                                }
                                <SelectGroup>
                                    <SelectLabel>Networks</SelectLabel>
                                    {
                                        availableSourceLayers?.filter(l => l.name !== 'osmosis_mainnet').map(network => (
                                            <SelectItem key={network.name} value={network.name}>
                                                <div className='flex gap-2 items-center'>
                                                    <Image
                                                        className='rounded-md h-6 w-6'
                                                        alt={network.display_name}
                                                        src={`${network?.logo}`}
                                                        height="40"
                                                        width="40"
                                                        loading="eager"
                                                    />
                                                    <span>{network.display_name}</span>
                                                </div>
                                            </SelectItem>
                                        ))
                                    }
                                </SelectGroup>
                            </div>
                        </SelectContent>
                    </Select>
                    {
                        selectedSource &&
                        <div className="flex flex-row space-x-3 items-center">
                            <div>
                                Lock
                            </div>
                            <ToggleButton disabled={!queryParams.from || queryParams.from === "none"} onChange={(v) => handleFieldChange("lockFrom", v)} value={queryParams.lockFrom} name="Lock source" />
                            <div>
                                Hide
                            </div>
                            <ToggleButton disabled={!queryParams.from || queryParams.from === "none"} onChange={(v) => handleFieldChange("hideFrom", v)} value={queryParams.hideFrom} name="Hide source" />
                        </div>
                    }
                </div>
                <div className='space-y-2 flex flex-col gap-1 p-3 bg-secondary-700/70 rounded-xl'>
                    <div className="flex flex-col">
                        <label className='text-lg text-primary-text font-semibold'>
                            Predefined Source Asset
                        </label>
                    </div>
                    <Select disabled={!selectedSource} value={queryParams.fromAsset ? queryParams.fromAsset : undefined} onValueChange={v => handleFieldChange("fromAsset", v)}>
                        <SelectTrigger id="fromAsset" aria-label="sourceAsset" className="w-full text-lg">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <div className='divide-y divide-secondary-400'>
                                <SelectItem key="none" value={"none"}>
                                    <div className='flex gap-2 items-center text-primary-text/50'>
                                        <span>None</span>
                                    </div>
                                </SelectItem>
                                <SelectGroup>
                                    {
                                        sourceTokens?.map(c => (
                                            <SelectItem key={c.symbol} value={c.symbol}>
                                                <div className='flex gap-2 items-center'>
                                                    <Image
                                                        className='rounded-md h-6 w-6'
                                                        alt={c.symbol}
                                                        src={c.logo}
                                                        height="40"
                                                        width="40"
                                                        loading="eager"
                                                    />
                                                    <span>{c.symbol}</span>
                                                </div>
                                            </SelectItem>
                                        ))
                                    }
                                </SelectGroup>
                            </div>
                        </SelectContent>
                    </Select>
                    {
                        queryParams.fromAsset && queryParams.fromAsset !== "none" &&
                        <div className="flex flex-row space-x-3 items-center">
                            <div>
                                Lock source asset
                            </div>
                            <ToggleButton disabled={!queryParams.fromAsset || queryParams.fromAsset === "none"} onChange={(v) => handleFieldChange("lockFromAsset", v)} value={queryParams.lockFromAsset} name="Lock source asset" />
                        </div>
                    }
                    {
                        !selectedDestination &&
                        <span className="text-sm text-primary-text/50 break-all">
                            * Predefined source is required for setting <br /> these value
                        </span>
                    }
                </div>
                <div className='space-y-2 flex flex-col gap-1 p-3 bg-secondary-700/70 rounded-xl'>
                    <label className='text-lg text-primary-text font-semibold'>
                        Predefined Destination
                    </label>
                    <Select value={queryParams.to ? queryParams.to : undefined} onValueChange={v => handleFieldChange("to", v)}>
                        <SelectTrigger id="from" aria-label="source" className="w-full text-lg cursor-pointer">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <div className='divide-y divide-secondary-400'>
                                <SelectItem key="none" value={"none"}>
                                    <div className='flex gap-2 items-center text-primary-text/50'>
                                        <span>None</span>
                                    </div>
                                </SelectItem>
                                {
                                    availableDestinationExchanges !== null &&
                                    <SelectGroup>
                                        <SelectLabel>Exchanges</SelectLabel>
                                        {

                                            availableDestinationExchanges?.map(cex => (
                                                <SelectItem key={cex.name} value={cex.name}>
                                                    <div className='flex gap-2 items-center'>
                                                        <Image
                                                            className='rounded-md h-6 w-6'
                                                            alt={cex.display_name}
                                                            src={`${cex?.logo}`}
                                                            height="40"
                                                            width="40"
                                                            loading="eager"
                                                        />
                                                        <span>{cex.display_name}</span>
                                                    </div>
                                                </SelectItem>
                                            ))
                                        }
                                    </SelectGroup>
                                }
                                <SelectGroup>
                                    <SelectLabel>Networks</SelectLabel>
                                    {
                                        availableDestinationLayers?.filter(l => l.name !== 'osmosis_mainnet').map(network => (
                                            <SelectItem key={network.name} value={network.name}>
                                                <div className='flex gap-2 items-center'>
                                                    <Image
                                                        className='rounded-md h-6 w-6'
                                                        alt={network.display_name}
                                                        src={`${network?.logo}`}
                                                        height="40"
                                                        width="40"
                                                        loading="eager"
                                                    />
                                                    <span>{network.display_name}</span>
                                                </div>
                                            </SelectItem>
                                        ))
                                    }
                                </SelectGroup>
                            </div>
                        </SelectContent>
                    </Select>
                    {
                        selectedDestination &&
                        <div className="flex flex-row space-x-3 items-center">
                            <div>
                                Lock
                            </div>
                            <ToggleButton disabled={!queryParams.to || queryParams.to === "none"} onChange={(v) => handleFieldChange("lockTo", v)} value={queryParams.lockTo} name="Lock destination" />
                            <div>
                                Hide
                            </div>
                            <ToggleButton disabled={!queryParams.to || queryParams.to === "none"} onChange={(v) => handleFieldChange("hideTo", v)} value={queryParams.hideTo} name="Hide Destination" />
                        </div>
                    }
                </div>
                <div className='space-y-2 flex flex-col gap-1 p-3 bg-secondary-700/70 rounded-xl'>
                    <div className="flex flex-col">
                        <label className='text-lg text-primary-text font-semibold'>
                            Predefined Destination Asset
                        </label>
                    </div>
                    <Select disabled={!selectedSource} value={queryParams.toAsset ? queryParams.toAsset : undefined} onValueChange={v => handleFieldChange("toAsset", v)}>
                        <SelectTrigger id="toAsset" aria-label="destinationAsset" className="w-full text-lg">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <div className='divide-y divide-secondary-400'>
                                <SelectItem key="none" value={"none"}>
                                    <div className='flex gap-2 items-center text-primary-text/50'>
                                        <span>None</span>
                                    </div>
                                </SelectItem>
                                <SelectGroup>
                                    {
                                        destinationTokens?.map(c => (
                                            <SelectItem key={c.symbol} value={c.symbol}>
                                                <div className='flex gap-2 items-center'>
                                                    <Image
                                                        className='rounded-md h-6 w-6'
                                                        alt={c.symbol}
                                                        src={c.logo}
                                                        height="40"
                                                        width="40"
                                                        loading="eager"
                                                    />
                                                    <span>{c.symbol}</span>
                                                </div>
                                            </SelectItem>
                                        ))
                                    }
                                </SelectGroup>
                            </div>
                        </SelectContent>
                    </Select>
                    {
                        queryParams.toAsset && queryParams.toAsset !== "none" &&
                        <div className="flex flex-row space-x-3 items-center">
                            <div>
                                Lock destination asset
                            </div>
                            <ToggleButton disabled={!queryParams.toAsset || queryParams.toAsset === "none"} onChange={(v) => handleFieldChange("lockToAsset", v)} value={queryParams.lockToAsset} name="Lock destination asset" />
                        </div>
                    }
                    {
                        !selectedDestination &&
                        <span className="text-sm text-primary-text/50 break-all">
                            * Predefined destination is required for setting <br /> these value
                        </span>
                    }
                </div>
                <div className='space-y-2 flex flex-col gap-1 p-3 bg-secondary-700/70 rounded-xl'>
                    <div className="flex flex-row space-x-3 items-center">
                        <label className='text-lg text-primary-text font-semibold space-x-2'>
                            Hide refuel
                        </label>
                        <ToggleButton onChange={(v) => handleFieldChange("hideRefuel", v)} value={queryParams.hideRefuel} name="Hide refuel" />
                    </div>
                </div>
                <div className='space-y-2 flex flex-col gap-1 p-3 bg-secondary-700/70 rounded-xl'>
                    <label className='text-lg text-primary-text font-semibold'>
                        Action button text
                    </label>
                    <input
                        onChange={e => handleFieldChange("actionButtonText", e.target.value)}
                        value={queryParams.actionButtonText}
                        autoCorrect="off"
                        type={"text"}
                        tabIndex={0}
                        placeholder="Swap now"
                        className={`disabled:cursor-not-allowed placeholder:text-primary-text/50 grow h-12 border-none leading-4  block w-full bg-secondary-600 py-2 px-3 text-lg rounded-lg truncate hover:overflow-x-scroll focus:ring-0 focus:outline-none`}
                    />
                </div>
                <div className='space-y-2 flex flex-col gap-1 p-3 bg-secondary-700/70 rounded-xl'>
                    <div className="flex flex-col">
                        <label className='text-lg text-primary-text font-semibold'>
                            User account display name
                        </label>
                    </div>
                    <input
                        onChange={e => handleFieldChange("account", e.target.value)}
                        value={queryParams.account}
                        disabled={!queryParams.hideFrom}
                        autoCorrect="off"
                        type={"text"}
                        tabIndex={0}
                        placeholder="fancy.eth / 0x1234"
                        className={`disabled:cursor-not-allowed placeholder:text-primary-text/50 grow h-12 border-none leading-4  block w-full bg-secondary-600 py-2 px-3 text-lg rounded-lg truncate hover:overflow-x-scroll focus:ring-0 focus:outline-none`}
                    />
                    {
                        !queryParams.hideFrom &&
                        <span className="text-sm text-primary-text/50 break-all">
                            * Source should be hidden
                        </span>
                    }
                </div>
            </div>
        </div>
    </div >
}
type ToggleButtonProps = {
    value: boolean | undefined;
    onChange: (isChecked: boolean) => void;
    disabled?: boolean;
    name?: string;
}

const ToggleButton: FC<ToggleButtonProps> = ({ name, onChange, value, disabled }) => {
    return (
        <Switch
            disabled={disabled}
            checked={value}
            onChange={onChange}
            className={cn(
                value ? 'bg-primary' : 'bg-secondary-500',
                'relative inline-flex flex-shrink-0 h-6 w-11 border-2 border-transparent rounded-full cursor-pointer transition-colors ease-in-out duration-200 focus:outline-none'
            )}
        >
            <span className="sr-only">Use setting</span>
            <span
                className={cn(
                    value ? 'translate-x-5 bg-white' : 'bg-secondary-200 translate-x-0',
                    'pointer-events-none relative inline-block h-5 w-5 rounded-full shadow transform ring-0 transition ease-in-out duration-200'
                )}
            >
                <span
                    className={cn(
                        value ? 'opacity-0 ease-out duration-100' : 'opacity-100 ease-in duration-200',
                        'absolute inset-0 h-full w-full flex items-center justify-center transition-opacity'
                    )}
                    aria-hidden="true"
                >
                    <svg className="h-3 w-3 text-white" fill="none" viewBox="0 0 12 12">
                        <path
                            d="M4 8l2-2m0 0l2-2M6 6L4 4m2 2l2 2"
                            stroke="currentColor"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                    </svg>
                </span>
                <span
                    className={cn(
                        value ? 'opacity-100 ease-in duration-200' : 'opacity-0 ease-out duration-100',
                        'absolute inset-0 h-full w-full flex items-center justify-center transition-opacity'
                    )}
                    aria-hidden="true"
                >
                    <svg className="h-3 w-3 text-primary-800" fill="currentColor" viewBox="0 0 12 12">
                        <path d="M3.707 5.293a1 1 0 00-1.414 1.414l1.414-1.414zM5 8l-.707.707a1 1 0 001.414 0L5 8zm4.707-3.293a1 1 0 00-1.414-1.414l1.414 1.414zm-7.414 2l2 2 1.414-1.414-2-2-1.414 1.414zm3.414 2l4-4-1.414-1.414-4 4 1.414 1.414z" />
                    </svg>
                </span>
            </span>
        </Switch>
    )
}

const Skeleton = () => {
    return <div className="h-[700px] shadow rounded-md p-4 max-w-sm w-full mx-auto">
        <div className="animate-pulse flex justify-between">
            <div className="flex-1 space-y-8 py-1">
                <div className="flex-1 space-y-8 py-10">
                    <div className="space-y-3">
                        <div className="grid grid-cols-6 gap-4">
                            <div className="h-2 bg-slate-700 rounded col-span-1"></div>
                        </div>
                        <div className="h-12 bg-slate-700 rounded"></div>
                    </div>
                    <div className="space-y-3">
                        <div className="grid grid-cols-6 gap-4">
                            <div className="h-2 bg-slate-700 rounded col-span-1"></div>
                        </div>
                        <div className="h-12 bg-slate-700 rounded"></div>
                    </div>
                    <div className="space-y-3">
                        <div className="grid grid-cols-6 gap-4">
                            <div className="h-2 bg-slate-700 rounded col-span-3"></div>
                        </div>
                        <div className="h-12 bg-slate-700 rounded"></div>
                    </div>
                    <div className="space-y-3">
                        <div className="grid grid-cols-6 gap-4">
                            <div className="h-2 bg-slate-700 rounded col-span-2"></div>
                        </div>
                        <div className="h-12 bg-slate-700 rounded"></div>
                    </div>
                    <div className="h-12 bg-slate-700 rounded"></div>
                </div>
                <div className="h-12 bg-slate-700 rounded-lg"></div>
            </div>
        </div>
    </div>
}

class QueryParams {
    from?: string = "";
    to?: string = "";
    lockAddress?: boolean = false;
    lockFrom?: boolean = false;
    lockTo?: boolean = false;

    lockFromAsset?: boolean = false;
    lockToAsset?: boolean = false;

    fromAsset?: string = "";
    toAsset?: string = "";
    destAddress?: string = "";
    hideRefuel?: boolean = false;
    hideAddress?: boolean = false;
    hideFrom?: boolean = false;
    hideTo?: boolean = false;
    amount?: string = "";
    externalId?: string = ""
    signature?: string = "";
    timestamp?: string = "";
    apiKey?: string = "";
    balances?: string = "";
    account?: string = "";
    actionButtonText?: string = "";
    theme?: string = "";
    appName?: string = "";
    hideLogo?: boolean = false

    // Obsolate
    sourceExchangeName?: string = "";
    destNetwork?: string = "";
    lockNetwork?: boolean = false;
    lockExchange?: boolean = false;
    addressSource?: string = "";
    asset?: string = "";
    lockAsset?: boolean = false;
}

export default Integration