import * as React from "react"
import { cn } from "@/lib/utils"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowUpDownIcon, Tick02Icon } from "@hugeicons/core-free-icons"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "./command"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"
import { Button } from "./button"
import { SmartAvatar } from "./smart-avatar"
import Link from "next/link"
import type { LinkProps } from "next/link"

export interface SwitcherItem {
    label: string
    value: string | number
    logo?: string
}

interface SwitcherProps {
    items: SwitcherItem[]
    selected: SwitcherItem
    selectedHref: LinkProps["href"]
    groupHeading: string
    inputPlaceholder: string
    emptyText: string
    ariaLabel: string
    listClassName?: string
    onSelect: (item: SwitcherItem) => void
    className?: string
}

export function Switcher({
    items,
    selected,
    selectedHref,
    groupHeading,
    inputPlaceholder,
    emptyText,
    ariaLabel,
    listClassName,
    onSelect,
    className,
}: SwitcherProps) {
    const [open, setOpen] = React.useState(false)

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <div className="flex min-w-0 items-center gap-1">
                <Link href={selectedHref} className="flex min-w-0 items-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground">
                    <SmartAvatar src={selected.logo} seed={selected.label} className="mr-2 shrink-0" />
                    <span className="truncate">{selected.label}</span>
                </Link>
                <PopoverTrigger asChild>
                    <Button
                        variant="ghost"
                        role="combobox"
                        aria-expanded={open}
                        aria-label={ariaLabel}
                        className={cn("w-fit shrink-0 cursor-pointer justify-between p-1 text-muted-foreground hover:text-foreground focus-visible:text-foreground data-[state=open]:text-foreground", className)}
                    >
                        <HugeiconsIcon icon={ArrowUpDownIcon} className="h-4 w-4 shrink-0" />
                    </Button>
                </PopoverTrigger>
            </div>
            <PopoverContent align="start" className="w-[min(250px,calc(100vw-2rem))] p-0">
                <Command>
                    <CommandList className={listClassName}>
                        <CommandInput placeholder={inputPlaceholder} />
                        <CommandEmpty>{emptyText}</CommandEmpty>
                        <CommandGroup heading={groupHeading}>
                            {items.map((item) => (
                                <CommandItem
                                    key={item.value}
                                    onSelect={() => {
                                        setOpen(false)
                                        onSelect(item)
                                    }}
                                    className="text-sm flex items-center w-full justify-between"
                                >
                                    <div className="flex items-center gap-1">
                                        <SmartAvatar src={item.logo} seed={item.label} className="mr-2" />
                                        {item.label}
                                    </div>
                                    <HugeiconsIcon
                                        icon={Tick02Icon}
                                        className={cn(
                                            "h-4 w-4",
                                            selected.value === item.value ? "opacity-100" : "opacity-0"
                                        )}
                                    />
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    )
}
