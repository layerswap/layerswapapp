"use client";
import { createContext, useContext, type ReactNode } from "react";

export type PortalContainers = {
    /** Where popovers, tooltips and the drawer portal to. `null` means `document.body`. */
    getContainer: () => HTMLElement | null
    /** Narrower drawer target for `placement="widget-body"` on mobile. */
    getBodyContainer?: () => HTMLElement | null
    /** On mobile, portal drawers to the page instead of the container. */
    enablePortal?: boolean
    /** Popovers and tooltips only: overrides `getContainer`, e.g. to stack above a sheet. */
    getOverlayContainer?: () => HTMLElement | null
}

const DEFAULT_CONTAINERS: PortalContainers = { getContainer: () => null }

const PortalContainerContext = createContext<PortalContainers>(DEFAULT_CONTAINERS)

/**
 * Overlays portal outside their trigger, but ui-kit's styles only apply under
 * `.layerswap-styles`. The host names an element inside that scope; without a
 * provider, overlays fall back to `document.body` and wrap themselves in it.
 */
export function PortalContainerProvider({ value, children }: { value: PortalContainers, children: ReactNode }) {
    return <PortalContainerContext.Provider value={value}>{children}</PortalContainerContext.Provider>
}

export function usePortalContainers(): PortalContainers {
    return useContext(PortalContainerContext)
}

/** The popover/tooltip target. */
export function usePortalContainer(): HTMLElement | null {
    const { getContainer, getOverlayContainer } = useContext(PortalContainerContext)
    if (typeof document === 'undefined') return null
    return getOverlayContainer?.() ?? getContainer()
}
