import { DrawerSurfaceView, DrawerBodyView, DrawerHeadingGroup, DrawerTitleView, DrawerCloseButton, DrawerBackdropView } from "./DrawerPresentation";
import { Dispatch, FC, ReactNode, SetStateAction, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import { useWindowDimensions } from '@layerswap/utils/react';
import { ChevronUp } from 'lucide-react';
import { useMeasure } from '@uidotdev/usehooks';
import { SnapElement, SnapPointsProvider, useSnapPoints } from './snapPointsContext';
import { usePortalContainers } from '../../lib/portal';
import { AnimatePresence, motion } from 'framer-motion';
import { Drawer } from './vaul';

export type DrawerPlacement = 'default' | 'widget-body';

export type VaulDrawerProps = {
    children: ReactNode;
    show: boolean;
    setShow: Dispatch<SetStateAction<boolean>>;
    header?: ReactNode;
    description?: ReactNode;
    modalId: string;
    onClose?: () => void;
    onAnimationEnd?: (open: boolean) => void;
    className?: string;
    mode?: 'snapPoints' | 'fitHeight';
    /** Keep the drawer below the widget header on mobile when using widget-body. */
    placement?: DrawerPlacement;
    dismissible?: boolean;
    nonModal?: boolean;
    /** Opt into modal focus behavior independently of the portal placement. */
    modal?: boolean;
    /** Fallback when the element that opened a modal drawer has been removed. */
    returnFocusRef?: RefObject<HTMLElement | null>;
}

const Comp: FC<VaulDrawerProps> = ({ children, show, setShow, header, description, onClose, onAnimationEnd, className, modalId, mode = 'snapPoints', placement = 'default', dismissible = true, nonModal, modal, returnFocusRef }) => {
    const { getContainer, getBodyContainer, enablePortal = false } = usePortalContainers();
    const { isMobile: isMobileWithoutPortal } = useWindowDimensions();
    const isMobile = isMobileWithoutPortal && enablePortal;
    let [headerRef, { height }] = useMeasure();
    const { setHeaderHeight } = useSnapPoints()
    const expandRef = useRef<HTMLDivElement>(null);
    const drawerContentRef = useRef<HTMLDivElement>(null);
    const previousFocus = useRef<HTMLElement | null>(null);

    const [loaded, setLoaded] = useState(false);
    const [snap, setSnap] = useState<number | string | null>(null);
    const [snapElement, setSnapElement] = useState<SnapElement | null>(null);

    const { snapPoints, snapElemenetsHeight } = useSnapPoints()
    const snapPointsHeight = useMemo(() => snapPoints.map((item) => item.height), [snapPoints]);

    const isFitHeightMode = mode === 'fitHeight';
    const isSnapPointsMode = mode === 'snapPoints';
    const isLastSnap = isSnapPointsMode ? snapElement?.id === snapPoints[snapPoints.length - 1]?.id : true;
    const isFullHeightSnap = isSnapPointsMode && snapElement?.height === 1;

    const snapPointsSettled = snapElemenetsHeight.length > 0 && snap !== null && snapPointsHeight.includes(snap);
    const everSettledRef = useRef(false);
    if (snapPointsSettled) everSettledRef.current = true;
    const parked = isSnapPointsMode && !everSettledRef.current;

    const snapPointsProps = useMemo(() => {
        if (!isSnapPointsMode) return {};
        return {
            snapPoints: snapPointsHeight,
            activeSnapPoint: snap,
            setActiveSnapPoint: setSnap,
            fadeFromIndex: 0 as const,
            onDrag: (e: any) => { if (e.movementY < 0 && !expandRef.current?.classList.contains('hidden')) expandRef.current?.classList.add('hidden') }
        };
    }, [mode, snapPointsHeight, snap]);

    const goToNextSnap = () => {
        if (!snapElement || isFitHeightMode) return;
        setSnapElement(snapPoints.find((item) => item.id === snapElement.id + 1) || null);
    }

    useEffect(() => {
        if (isFitHeightMode || !show || snapPoints.length === 0 || snapElemenetsHeight.length === 0) return;
        setSnapElement(snapPoints.find((item) => item.id === snapElement?.id) || snapPoints[0]);
    }, [snapPoints, show, mode, snapElement?.id, snapElemenetsHeight.length])

    useEffect(() => {
        if (isFitHeightMode || !snapElement || snapElement.height === snap) return;
        setSnap(snapElement.height)
    }, [snapElement, mode, snap])

    useEffect(() => {
        if (isFitHeightMode || !snap || snap === snapElement?.height) return
        setSnapElement(snapPoints.find((item) => item.height === snap) || null)
    }, [snap, mode, snapElement?.height, snapPoints])

    useEffect(() => {
        if (!height) return;
        setHeaderHeight(height);
    }, [height, setHeaderHeight])

    useEffect(() => {
        if (!isFitHeightMode || !show) return;

        let isActive = true;
        const rafId = requestAnimationFrame(() => {
            if (!isActive) return;
            const wrapper = drawerContentRef.current;
            const drawer = wrapper?.closest('[data-vaul-drawer]') as HTMLElement;
            if (!drawer || !wrapper) return;

            const maxHeight = isMobile ? window.innerHeight : (getContainer()?.offsetHeight ?? window.innerHeight);

            drawer.style.maxHeight = `${maxHeight}px`;
            wrapper.style.cssText = 'flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden';
        });

        return () => {
            isActive = false;
            cancelAnimationFrame(rafId);
            const wrapper = drawerContentRef.current;
            if (wrapper) {
                const drawer = wrapper.closest('[data-vaul-drawer]') as HTMLElement;
                drawer?.style.removeProperty('maxHeight');
                wrapper.style.cssText = '';
            }
        };
    }, [mode, show, isMobile])

    const handleOpenChange = (open: boolean) => {
        if (isSnapPointsMode) setSnap(open && snapPoints.length > 0 && snapElemenetsHeight.length > 0 ? snapPoints[0].height : null);
        setShow(open);
        if (!open) return onClose && onClose()
    }

    const rememberFocus = () => {
        const active = document.activeElement;
        previousFocus.current = active instanceof HTMLElement && active !== document.body ? active : null;
    }

    const restoreFocus = (event: Event) => {
        event.preventDefault();
        const opener = previousFocus.current;
        previousFocus.current = null;
        const target = opener?.isConnected ? opener : returnFocusRef?.current;
        target?.focus({ preventScroll: true });
    }

    useEffect(() => {
        setLoaded(true);
    }, []);

    // Inject theme styles into document head for mobile modals
    useEffect(() => {
        if (isMobile) {
            const styleId = 'vaul-modal-theme-styles';
            let styleElement = document.getElementById(styleId);

            if (!styleElement) {
                styleElement = document.createElement('style');
                styleElement.id = styleId;
                styleElement.textContent = vaulStyles;
                document.head.appendChild(styleElement);
            }
        }

        return () => {
            // Clean up when component unmounts
            const styleElement = document.getElementById('vaul-modal-theme-styles');
            if (styleElement && !isMobile) {
                styleElement.remove();
            }
        };
    }, [isMobile]);

    if (!loaded) return null;

    const widgetBody = isMobileWithoutPortal && placement === 'widget-body'
        ? getBodyContainer?.() ?? null
        : null;
    const container = widgetBody ?? (isMobile ? undefined : getContainer());

    return (
        <Drawer.Root
            open={show}
            onOpenChange={handleOpenChange}
            container={container}
            {...snapPointsProps}
            modal={modal ?? (isMobile && !nonModal)}
            autoFocus={modal === true}
            repositionInputs={false}
            onAnimationEnd={(e) => { onAnimationEnd && onAnimationEnd(e) }}
            handleOnly={isMobileWithoutPortal}
            dismissible={dismissible}
        >
            <Drawer.Portal>
                <div className="layerswap-styles">
                {isMobile ? (
                    dismissible ? (
                        <Drawer.Close asChild>
                            <Drawer.Overlay
                                className='fixed inset-0 z-50 bg-black/50 block'
                            />
                        </Drawer.Close>
                    ) : (
                        <Drawer.Overlay
                            className='fixed inset-0 z-50 bg-black/50 block'
                        />
                    )
                ) : (
                    <AnimatePresence>
                        {show && (
                            dismissible && !modal ? (
                                <Drawer.Close asChild key={`backdrop-${modalId}`}>
                                    <DrawerBackdropView key={`backdrop-${modalId}`} />
                                </Drawer.Close>
                            ) : modal ? (
                                <Drawer.Overlay asChild forceMount key={`backdrop-${modalId}`}>
                                    <DrawerBackdropView />
                                </Drawer.Overlay>
                            ) : (
                                <DrawerBackdropView key={`backdrop-${modalId}`} />
                            )
                        )}
                    </AnimatePresence>
                )}
                <Drawer.Content
                    asChild
                    {...(!description && { 'aria-describedby': undefined })}
                    onOpenAutoFocus={modal ? rememberFocus : undefined}
                    onCloseAutoFocus={modal ? restoreFocus : undefined}
                >
                <DrawerSurfaceView
                    fitHeight={isFitHeightMode} fullHeight={snap === 1} portal={enablePortal && !widgetBody} className={className}
                    data-testid="content" data-fit-height={isFitHeightMode ? 'true' : undefined}
                    style={parked ? { transform: 'translate3d(0, 100%, 0)', animation: 'none', transition: 'none' } : undefined}
                >
                    <DrawerHeadingGroup ref={headerRef} snapPoints={isSnapPointsMode}
                        handle={isMobileWithoutPortal && dismissible && <Drawer.Handle className="w-12! bg-primary-text-tertiary!" />}
                        title={(header || dismissible) && <Drawer.Title asChild><DrawerTitleView>{header}</DrawerTitleView></Drawer.Title>}
                        close={dismissible && <Drawer.Close asChild><DrawerCloseButton /></Drawer.Close>}
                        description={description && <Drawer.Description className="text-sm mt-2 text-secondary-text px-4">{description}</Drawer.Description>}
                    />
                    <DrawerBodyView
                        fitHeight={isFitHeightMode} fullHeight={isFullHeightSnap}
                        ref={isFitHeightMode ? drawerContentRef : undefined}
                        id="virtualListContainer"
                    >
                        {children}
                        <AnimatePresence>
                            {
                                isSnapPointsMode && !isLastSnap && snapElement &&
                                <motion.div
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    exit={{ opacity: 0 }}
                                    transition={{ duration: 0.15 }}
                                    ref={expandRef}
                                    style={{ top: `${Number(snapElement.height?.toString().replace('px', '')) - 88}px` }} className='w-full fixed left-0 z-50'>
                                    <button type='button' onClick={goToNextSnap} className="w-full px-4 pt-10 pb-4 justify-center from-secondary-700 bg-linear-to-t items-center gap-2 inline-flex text-secondary-text">
                                        <ChevronUp className="w-6 h-6 relative" />
                                        <div className="text-sm font-medium">Expand</div>
                                    </button>
                                </motion.div>
                            }
                        </AnimatePresence>
                        {isMobile && !isFullHeightSnap && <VaulFooter snapElement={snapElement} mode={mode} />}
                    </DrawerBodyView>
                    {(!isMobile || isFullHeightSnap) && <VaulFooter snapElement={snapElement} mode={mode} />}
                </DrawerSurfaceView>
                </Drawer.Content>
                </div>
            </Drawer.Portal>
        </Drawer.Root>
    );
}

const WALLET_MODAL_FOOTER_ID = 'walletModalFooter';

const VaulFooter: FC<{ snapElement: SnapElement | null; mode?: 'snapPoints' | 'fitHeight' }> = ({ snapElement, mode = 'snapPoints' }) => {
    let [ref, { height }] = useMeasure();
    const { setFooterHeight } = useSnapPoints()

    useEffect(() => {
        setFooterHeight(height || 0);
    }, [height])

    const isFullHeightSnap = mode === 'snapPoints' && snapElement?.height === 1;

    return <div
        ref={ref}
        id={WALLET_MODAL_FOOTER_ID}
        style={{
            top: mode === 'snapPoints' && !isFullHeightSnap ? `${Number(snapElement?.height?.toString().replace('px', '')) - 50}px` : undefined
        }}
        className={clsx('w-full left-0 z-50', isFullHeightSnap ? 'shrink-0' : 'max-sm:absolute')}
    />
}

const VaulDrawerSnap: FC<React.HTMLAttributes<HTMLDivElement> & { id: `item-${number}`, openFullHeight?: boolean }> = (props) => {
    const { openFullHeight, ...domProps } = props;

    let [ref, { height }] = useMeasure();
    const { setSnapElemenetsHeight } = useSnapPoints()

    useEffect(() => {
        if (!height) return;

        setSnapElemenetsHeight((prev) => {
            const id = Number(props.id?.replace('item-', ''));
            return [{ id, height: height as number, fullHeight: openFullHeight }, ...prev.filter((item) => item.id !== id)]
        })

    }, [height])

    return (
        <div {...domProps} className={props.className ?? 'pb-4'} id={props.id} ref={ref}>
            {props.children}
        </div>
    )
}

export const VaulDrawer: typeof Comp & { Snap: typeof VaulDrawerSnap } = (props) => {
    const { isMobile } = useWindowDimensions();

    return (
        <SnapPointsProvider isMobile={isMobile}>
            <Comp {...props}>
                {props.children}
            </Comp>
        </SnapPointsProvider>
    )

}

VaulDrawer.Snap = VaulDrawerSnap;


type Props = {
    children: React.ReactNode,
    isWalletModalOpen?: boolean
}

export const ModalFooterPortal: FC<Props> = ({ children, isWalletModalOpen }) => {
    const [target, setTarget] = useState<HTMLElement | null>(null);

    useEffect(() => {
        if (!isWalletModalOpen) {
            setTarget(null);
            return;
        }

        const sync = () => setTarget(document.querySelector<HTMLElement>(`.layerswap-styles #${WALLET_MODAL_FOOTER_ID}`));
        sync();

        const observer = new MutationObserver(sync);
        observer.observe(document.body, { childList: true, subtree: true });

        return () => observer.disconnect();
    }, [isWalletModalOpen]);

    return target ? createPortal(children, target) : null;
};

export default VaulDrawer;

const vaulStyles = `
[data-vaul-drawer] {
    touch-action: none;
    will-change: transform;
    transition: transform 0.5s cubic-bezier(0.32, 0.72, 0, 1);
    animation-duration: 0.5s;
    animation-timing-function: cubic-bezier(0.32, 0.72, 0, 1);
}
[data-vaul-drawer][data-vaul-snap-points='false'][data-vaul-drawer-direction='bottom'][data-state='open'] {
    animation-name: slideFromBottom;
}
[data-vaul-drawer][data-vaul-snap-points='true'][data-vaul-drawer-direction='bottom'] {
    transform: translate3d(0, var(--initial-transform, 100%), 0);
}
[data-vaul-drawer][data-vaul-delayed-snap-points='true'][data-vaul-drawer-direction='bottom'] {
    transform: translate3d(0, var(--snap-point-height, 0), 0);
}
[data-vaul-overlay][data-vaul-snap-points='false'] {
    animation-duration: 0.5s;
    animation-timing-function: cubic-bezier(0.32, 0.72, 0, 1);
}
[data-vaul-overlay][data-vaul-snap-points='false'][data-state='open'] {
    animation-name: fadeIn;
}
[data-vaul-overlay][data-state='closed'] {
    animation-name: fadeOut;
}
[data-vaul-animate='false'] {
    animation: none !important;
}
[data-vaul-overlay][data-vaul-snap-points='true'] {
    opacity: 0;
    transition: opacity 0.5s cubic-bezier(0.32, 0.72, 0, 1);
}
[data-vaul-overlay][data-vaul-snap-points='true'] {
    opacity: 1;
}
[data-vaul-drawer]:not([data-vaul-custom-container='true'])::after {
    content: '';
    position: absolute;
    background: inherit;
    background-color: inherit;
}
[data-vaul-drawer][data-vaul-drawer-direction='bottom']::after {
    top: 100%;
    bottom: initial;
    left: 0;
    right: 0;
    height: 200%;
}
[data-vaul-overlay][data-vaul-snap-points='true']:not([data-vaul-snap-points-overlay='true']):not([data-state='closed']) {
    opacity: 0;
}
[data-vaul-overlay][data-vaul-snap-points-overlay='true'] {
    opacity: 1;
}
[data-vaul-handle] {
    display: block;
    position: relative;
    opacity: 0.7;
    background: #e2e2e4;
    margin-left: auto;
    margin-right: auto;
    height: 5px;
    width: 32px;
    border-radius: 1rem;
    touch-action: pan-y;
}
[data-vaul-handle]:hover,
[data-vaul-handle]:active {
    opacity: 1;
}
[data-vaul-handle-hitarea] {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: max(100%, 2.75rem);
    height: max(100%, 2.75rem);
    touch-action: inherit;
}
@media (hover: hover) and (pointer: fine) {
    [data-vaul-drawer] {
        user-select: none;
    }
}
@media (pointer: fine) {
    [data-vaul-handle-hitarea] {
        width: 100%;
        height: 100%;
    }
}
@keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
}
@keyframes fadeOut {
    to { opacity: 0; }
}
@keyframes slideFromBottom {
    from { transform: translate3d(0, var(--initial-transform, 100%), 0); }
    to { transform: translate3d(0, 0, 0); }
}
@keyframes slideToBottom {
    to { transform: translate3d(0, var(--initial-transform, 100%), 0); }
}
`
