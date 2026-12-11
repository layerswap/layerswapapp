import { type ReactNode, type FormEvent, useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowDown01Icon, CheckmarkCircle02Icon, InformationCircleIcon } from "@hugeicons/core-free-icons"
import MobileTooltip from "@/components/mobile-tooltip"
import { Button, ButtonContent } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"

export type ProviderPreference = {
    enabled: boolean
    provider: string
    priceToleranceBps: string
    extraWaitMs: string
}

type AdvancedSettingsProps = {
    value: ProviderPreference
    savedValue: ProviderPreference
    providers: string[]
    limits: { minBps: number; maxBps: number; minExtraWaitMs: number; maxExtraWaitMs: number }
    onChange: (value: ProviderPreference) => void
    onEnabledChange: (enabled: boolean) => void
    onSave: () => void
    isSaving?: boolean
}

function validNumber(value: string, min: number, max: number) {
    return value.trim() !== "" && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max
}

type LimitControlProps = {
    id: string
    name: string
    label: string
    unit: string
    value: string
    min: number
    max: number
    valid: boolean
    disabled: boolean
    onChange: (value: string) => void
    children?: ReactNode
}

function LimitControl({ id, name, label, unit, value, min, max, valid, disabled, onChange, children }: LimitControlProps) {
    const [open, setOpen] = useState(false)
    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button id={`${id}-trigger`} type="button" variant="outline" size="sm" className="gap-2 text-muted-foreground" disabled={disabled} aria-invalid={!valid}>
                    {name}
                    <span className="font-medium tabular-nums text-foreground">{value === "" ? "-" : value} {unit}</span>
                    <HugeiconsIcon icon={ArrowDown01Icon} className="size-3.5" aria-hidden="true" />
                </Button>
            </PopoverTrigger>
            <PopoverContent align="start" aria-label={label} className="max-w-[calc(100vw-2rem)] gap-2">
                <div className="flex h-5 items-center gap-1"><Label htmlFor={id}>{label}</Label>{children}</div>
                <Input id={id} value={value} disabled={disabled} inputMode="numeric" required aria-invalid={!valid} aria-describedby={valid ? undefined : `${id}-help`}
                    onChange={event => { if (/^\d*$/.test(event.target.value)) onChange(event.target.value) }}
                    onKeyDown={event => {
                        if (event.key === "Enter" && valid) {
                            event.preventDefault()
                            setOpen(false)
                        }
                    }} />
                {!valid && <p id={`${id}-help`} className="text-sm text-destructive">Enter a whole number between {min} and {max} {unit}.</p>}
            </PopoverContent>
        </Popover>
    )
}

export function AdvancedSettings({ value, savedValue, providers, limits, onChange, onEnabledChange, onSave, isSaving = false }: AdvancedSettingsProps) {
    const bpsValid = validNumber(value.priceToleranceBps, limits.minBps, limits.maxBps)
    const waitValid = validNumber(value.extraWaitMs, limits.minExtraWaitMs, limits.maxExtraWaitMs)
    const previewBps = Number(bpsValid ? value.priceToleranceBps : savedValue.priceToleranceBps)
    const previewWaitMs = Number(waitValid ? value.extraWaitMs : savedValue.extraWaitMs)
    const valid = !value.enabled || (bpsValid && waitValid && providers.includes(value.provider))
    const dirty = (Object.keys(value) as (keyof ProviderPreference)[]).some(key => value[key] !== savedValue[key])

    function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        if (valid && dirty && !isSaving) onSave()
    }

    return (
        <form onSubmit={submit} className="min-w-0 space-y-5">
            <Card>
                <CardHeader>
                    <CardTitle>Preferred Swap Provider</CardTitle>
                    <CardDescription>Give your preferred provider priority when its quote meets both the price and wait limits.</CardDescription>
                </CardHeader>
                <CardContent className="flex items-center justify-between gap-4">
                    <span id="prefer-provider-label" className="text-sm font-medium">Enable provider preference</span>
                    <Switch id="prefer-provider" aria-labelledby="prefer-provider-label" className="after:hidden" checked={value.enabled} disabled={isSaving} onCheckedChange={onEnabledChange} />
                </CardContent>
                <CardFooter>
                    <div className="text-sm"><ProviderSettingsHelp /></div>
                </CardFooter>
            </Card>
            {value.enabled && (
                <>
                    <Card>
                        <CardHeader>
                            <CardTitle>Provider settings</CardTitle>
                            <CardDescription>Choose which swap provider Layerswap should prioritize for your app.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <Label htmlFor="preferred-provider" className="sr-only">Preferred provider</Label>
                            <Select value={value.provider} onValueChange={provider => onChange({ ...value, provider })} disabled={isSaving}>
                                <SelectTrigger id="preferred-provider" className="w-full sm:max-w-[400px]"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    {providers.map(provider => <SelectItem key={provider} value={provider}>{provider}</SelectItem>)}
                                </SelectContent>
                            </Select>
                            <div className="flex flex-wrap items-center gap-2">
                                <LimitControl name="Price tolerance" id="price-tolerance" label="Price tolerance (BPS)" unit="BPS" valid={bpsValid} min={limits.minBps} max={limits.maxBps} disabled={isSaving} value={value.priceToleranceBps} onChange={priceToleranceBps => onChange({ ...value, priceToleranceBps })}>
                                    <MobileTooltip trigger={<button type="button" className="inline-flex" aria-label="About price tolerance"><HugeiconsIcon icon={InformationCircleIcon} className="size-4 text-muted-foreground" /></button>}>
                                        BPS means basis points: 1 BPS = 0.01%. A 10 BPS tolerance lets your preferred provider pay up to 0.1% less than the best quote.
                                    </MobileTooltip>
                                </LimitControl>
                                <LimitControl name="Extra wait" id="extra-wait" label="Maximum extra wait (ms)" unit="ms" valid={waitValid} min={limits.minExtraWaitMs} max={limits.maxExtraWaitMs} disabled={isSaving} value={value.extraWaitMs} onChange={extraWaitMs => onChange({ ...value, extraWaitMs })} />
                            </div>
                        </CardContent>
                        <CardFooter>
                            <p className="min-w-0 flex-1 basis-full text-base leading-relaxed text-muted-foreground sm:basis-80">After the first quote arrives, wait up to <span className="font-medium text-foreground">{previewWaitMs.toLocaleString("en-US")} ms more</span> for <span className="font-medium text-foreground">{value.provider}</span>. Choose it if its payout is no more than <span className="font-medium text-foreground">{previewBps} BPS ({previewBps / 100}%)</span> below the best quote.</p>
                            <Button type="submit" disabled={isSaving || !dirty || !valid} aria-busy={isSaving}>
                                <ButtonContent loading={isSaving}>Save</ButtonContent>
                            </Button>
                        </CardFooter>
                    </Card>
                    <QuoteExample provider={value.provider} bps={previewBps} waitMs={previewWaitMs} providers={providers} />
                </>
            )}
        </form>
    )
}

const quoteAmountFormatter = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 6 })
const exampleAmountSent = 1000

function QuoteExample({ provider, bps, waitMs, providers }: { provider: string; bps: number; waitMs: number; providers: string[] }) {
    if (!providers.includes(provider)) return null

    const [first, second] = providers.filter(name => name !== provider)
    const preferred = { provider, payoutCents: 99_970, waitMs: first ? 150 : 0 }
    const quotes = [
        ...(first ? [{ provider: first, payoutCents: second ? 99_990 : 100_000, waitMs: 0 }] : []),
        ...(second ? [{ provider: second, payoutCents: 100_000, waitMs: 80 }] : []),
        preferred,
    ]
    const received = quotes.filter(quote => quote.waitMs <= waitMs).sort((a, b) => b.payoutCents - a.payoutCents)
    const best = received[0]
    const minimumCents = best.payoutCents * (10_000 - bps) / 10_000
    const priceWithinLimit = preferred.payoutCents * 10_000 >= best.payoutCents * (10_000 - bps)
    const timeWithinLimit = preferred.waitMs <= waitMs
    const selected = priceWithinLimit && timeWithinLimit ? preferred : best
    const amount = (cents: number) => quoteAmountFormatter.format(cents / 100)

    function explanation() {
        if (!first) return `${provider} is the only provider in this example.`
        if (selected === preferred) {
            return `${provider} wins: preferred, within ${waitMs} ms, and ${amount(best.payoutCents - preferred.payoutCents)} USDC below best (${amount(best.payoutCents - minimumCents)} USDC allowed).`
        }
        const failures = [
            !priceWithinLimit && `exceeds price tolerance by ${amount(minimumCents - preferred.payoutCents)} USDC`,
            !timeWithinLimit && `is ${preferred.waitMs - waitMs} ms late`,
        ].filter(Boolean).join(" and ")
        return `${selected.provider} wins: ${provider} ${failures}.`
    }

    return (
        <Card className="gap-4 sm:gap-4">
            <CardHeader className="gap-2">
                <CardTitle>Quote example</CardTitle>
                <CardDescription>{exampleAmountSent.toLocaleString("en-US")} USDT → USDC</CardDescription>
            </CardHeader>
            <CardContent>
                <table aria-label="Example provider quotes" className="w-full table-fixed text-sm">
                    <thead className="text-xs text-muted-foreground">
                        <tr className="border-b">
                            <th scope="col" className="w-[36%] pb-2.5 pr-1.5 text-left font-normal">Provider</th>
                            <th scope="col" className="w-[40%] px-1.5 pb-2.5 text-right font-normal">Payout</th>
                            <th scope="col" className="w-[24%] pb-2.5 pl-1.5 text-right font-normal">Arrival</th>
                        </tr>
                    </thead>
                    <tbody>
                        {quotes.map(quote => (
                            <tr key={quote.provider} className="border-b last:border-0">
                                <td className="py-3 pr-1.5 align-top">
                                    <div className="grid gap-0.5">
                                        <span className="flex items-center gap-1.5 font-medium">
                                            {quote.provider}
                                            {quote === selected && <HugeiconsIcon icon={CheckmarkCircle02Icon} className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />}
                                        </span>
                                        {quote === selected ? <span className="text-xs text-emerald-600 dark:text-emerald-400">Selected</span> : quote === preferred && <span className="text-xs text-muted-foreground">Preferred</span>}
                                    </div>
                                </td>
                                <td className="whitespace-nowrap px-1.5 py-3 text-right align-top font-medium tabular-nums">{amount(quote.payoutCents)} USDC</td>
                                <td className="whitespace-nowrap py-3 pl-1.5 text-right align-top tabular-nums text-muted-foreground">{quote.waitMs === 0 ? "First" : `+${quote.waitMs} ms`}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <p role="status" className="border-t pt-3.5 text-sm">{explanation()}</p>
            </CardContent>
        </Card>
    )
}

function ProviderSettingsHelp() {
    return (
        <Dialog>
            <DialogTrigger type="button" className="font-medium text-foreground underline-offset-4 hover:underline">What can I configure?</DialogTrigger>
            <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
                <DialogHeader className="pr-8">
                    <DialogTitle>Preferred provider settings</DialogTitle>
                    <DialogDescription>Choose which swap provider your app should favor, then configure these two limits for its quotes.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 sm:grid-cols-2">
                    <Card size="sm" className="shadow-none">
                        <CardHeader>
                            <CardTitle>Price tolerance (BPS)</CardTitle>
                            <CardDescription>How much lower your provider’s payout can be than the best quote. 1 BPS = 0.01%.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="space-y-1">
                                <p className="text-xs text-muted-foreground">Example</p>
                                <p className="text-xl font-medium tabular-nums">10 BPS <span className="text-sm font-normal text-muted-foreground">= 0.1%</span></p>
                            </div>
                            <p className="text-sm text-muted-foreground">If the best quote pays 1,000 USDC, your provider must pay at least <span className="font-medium text-foreground">999 USDC</span>.</p>
                        </CardContent>
                    </Card>
                    <Card size="sm" className="shadow-none">
                        <CardHeader>
                            <CardTitle>Maximum extra wait</CardTitle>
                            <CardDescription>How much longer to wait for your provider after the first quote arrives.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <p className="text-sm text-muted-foreground">Its quote can still be selected if it arrives within this window and meets your price tolerance.</p>
                        </CardContent>
                    </Card>
                </div>
                <div className="space-y-1 text-sm">
                    <p className="font-medium">Both limits must be met</p>
                    <p className="text-muted-foreground">If either limit is exceeded or your provider fails, the best available quote is selected.</p>
                </div>
            </DialogContent>
        </Dialog>
    )
}
