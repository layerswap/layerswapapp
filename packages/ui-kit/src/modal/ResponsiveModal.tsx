"use client";
import { useMemo, useRef, type ReactElement, type ReactNode } from "react";
import { useWindowDimensions } from "@layerswap/utils/react";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "../shadcn/dialog";
import { FamilyDrawer, type ViewsRegistry } from "./family-drawer/FamilyDrawer";

export type ResponsiveModalProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    /** A single element that opens the modal when clicked. */
    trigger: ReactElement;
    /** The dialog's accessible name. */
    title: string;
    /** Close when clicking outside. Off by default, so flows like a deposit can't be dismissed by accident. */
    closeOnOutsideClick?: boolean;
    /** The hosted view. It supplies its own surface. */
    children: ReactNode;
};

/**
 * A centered dialog on desktop and a draggable bottom sheet on mobile. The
 * hosted view supplies its own surface.
 */
export function ResponsiveModal({ open, onOpenChange, trigger, title, closeOnOutsideClick = false, children }: ResponsiveModalProps) {
    const { isMobile } = useWindowDimensions();

    // The drawer view must stay the same component across renders, or the
    // hosted flow remounts and loses its state; it reads children through a ref.
    const childrenRef = useRef(children);
    childrenRef.current = children;
    const drawerViews = useMemo<ViewsRegistry>(
        () => ({
            default: function ResponsiveModalView() {
                return <>{childrenRef.current}</>;
            },
        }),
        [],
    );

    if (isMobile) {
        return (
            <FamilyDrawer
                bare
                closeOnOutsideClick={closeOnOutsideClick}
                ariaLabel={title}
                open={open}
                onOpenChange={onOpenChange}
                trigger={trigger}
                views={drawerViews}
            />
        );
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogTrigger asChild>{trigger}</DialogTrigger>
            <DialogContent
                onInteractOutside={closeOnOutsideClick ? undefined : (e) => e.preventDefault()}
                showCloseButton={false}
                aria-describedby={undefined}
                className="!p-0 !bg-transparent !ring-0 !gap-0 sm:!max-w-md *:min-w-0"
            >
                <DialogTitle className="sr-only">{title}</DialogTitle>
                {children}
            </DialogContent>
        </Dialog>
    );
}
