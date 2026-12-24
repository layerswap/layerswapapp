'use client'
import { type LayerswapNetwork } from '@layerswap/widget-types';
import { FC, ReactNode, useMemo, useState } from "react"
import { Address, shortenString } from "@layerswap/utils";
import { useCopyClipboard, useWindowDimensions } from "@layerswap/utils/react";
import { useWalletListAdapters } from "@/lib/adapters";
import { AddressDetailsView } from "./AddressDetailsView";

type ExtendedAddressBaseProps = {
    address: string;
    isForCurrency?: boolean;
    addressClassNames?: string;
    onDisconnect?: () => void;
    onRemove?: () => void;
    showDetails?: boolean;
    title?: string;
    description?: string;
    logo?: string;
    children?: ReactNode
    shouldShowChevron?: boolean
    onPopoverOpenChange?: (open: boolean) => void;
    onTooltipOpenChange?: (open: boolean) => void;
    /** When provided, the popover Save button calls this instead of showing the inline name form for saving address to address book. */
    onSaveRequest?: () => void;
}
type ExtendedAddressProps = ExtendedAddressBaseProps
    & { network?: LayerswapNetwork, providerName?: string }

export const ExtendedAddress: FC<ExtendedAddressProps> = ({ address, network, providerName, isForCurrency, children, onDisconnect, onRemove, showDetails = false, title, description, logo: Logo, onPopoverOpenChange, onTooltipOpenChange, shouldShowChevron = true, onSaveRequest }) => {
    if (!network && !providerName) {
        return children ?? <p className="text-sm block font-medium text-secondary-text">
            {shortenString(address)}
        </p>
    }
    return <AddressDetailsPopover address={address} network={network!} providerName={providerName!} isForCurrency={isForCurrency} onDisconnect={onDisconnect} onRemove={onRemove} showDetails={showDetails} title={title} description={description} logo={Logo} onPopoverOpenChange={onPopoverOpenChange} onTooltipOpenChange={onTooltipOpenChange} shouldShowChevron={shouldShowChevron} onSaveRequest={onSaveRequest}>{children}</AddressDetailsPopover>
}
/** ExtendedAddress popover details for a wallet's address. */
export const walletAddressProps = (wallet: { displayName?: string, providerName?: string, icon?: string } | undefined) => ({
    showDetails: !!wallet,
    title: wallet?.displayName?.split("-")[0],
    description: wallet?.providerName,
    logo: wallet?.icon,
})

type AddressDetailsPopoverProps = ExtendedAddressBaseProps
    & ({ network: LayerswapNetwork, providerName?: string } | { network?: LayerswapNetwork, providerName: string })

const AddressDetailsPopover: FC<AddressDetailsPopoverProps> = ({ address, network, providerName, isForCurrency, children, onDisconnect, onRemove, showDetails = false, title, description, logo, onPopoverOpenChange, onTooltipOpenChange, shouldShowChevron = true, onSaveRequest }) => {
    const adapters = useWalletListAdapters()
    const [isCopied, setCopied] = useCopyClipboard()
    const [isPopoverOpen, setPopoverOpen] = useState(false)
    const [saving, setSaving] = useState(false)
    const { isMobile } = useWindowDimensions()

    const handlePopoverChange = (open: boolean) => {
        setPopoverOpen(open)
        if (!open) setSaving(false)
        onPopoverOpenChange?.(open)
    }

    const addr = useMemo(() =>
        new Address(address, network ?? null, providerName!),
        [address, network, providerName]
    );

    const { name: displayName, labeled: labeledAddress } = adapters.useAddressLabel(address, network, providerName)

    const saveNetworkType = network?.type ?? (providerName ? providerName.toLowerCase() : undefined)
    const canSave = !isForCurrency && !displayName && !!saveNetworkType && (!!onSaveRequest || !!adapters.renderSaveForm)

    return <AddressDetailsView address={address} network={network} providerName={providerName} isForCurrency={isForCurrency}
        shouldShowChevron={shouldShowChevron} showDetails={showDetails} title={title} description={description} logo={logo}
        displayName={displayName} label={labeledAddress} isCopied={isCopied} isPopoverOpen={isPopoverOpen} saving={saving} canSave={canSave}
        container={isMobile ? (document.querySelector("[data-vaul-drawer]") as HTMLElement | null) ?? undefined : undefined}
        onPopoverOpenChange={handlePopoverChange} onTooltipOpenChange={onTooltipOpenChange}
        onCopy={() => setCopied(addr.normalized)}
        onSave={() => { if (onSaveRequest) { setPopoverOpen(false); onSaveRequest(); } else { setSaving(true); } }}
        onDisconnect={onDisconnect && (() => { setPopoverOpen(false); onDisconnect(); })}
        onRemove={onRemove && (() => { setPopoverOpen(false); onRemove(); })}
        savingForm={saveNetworkType && !onSaveRequest && adapters.renderSaveForm?.({ address, network: { name: network?.name, type: saveNetworkType }, onDone: () => setSaving(false) })}
    >{children}</AddressDetailsView>
}
