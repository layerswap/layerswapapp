import { useTranslation } from "../lib/localization"
import clsx from 'clsx';
import type { CSSProperties, ReactNode } from 'react';

/** The live widget's chrome and sizing, without its application providers. */
export function WidgetFrame({
    children,
    header,
    overlay,
    enableWideVersion,
    isEmbedded,
    fitHeight,
    backgroundStyle,
    testnet,
    id = 'widget',
}: {
    children: ReactNode;
    header?: ReactNode;
    overlay?: ReactNode;
    enableWideVersion?: boolean;
    isEmbedded?: boolean;
    fitHeight?: boolean;
    backgroundStyle?: CSSProperties;
    testnet?: boolean;
    id?: string;
}) {
    const t = useTranslation();
    return (
        <div className="relative p-px h-full">
            {enableWideVersion && !isEmbedded && (
                <div className="invisible sm:visible absolute inset-0 rounded-[25px] bg-linear-to-t from-secondary-800 to-secondary-300 pointer-events-none" />
            )}
            <div
                id={id}
                style={backgroundStyle}
                className={clsx(
                    'sm:pb-4 rounded-3xl w-full overflow-hidden relative bg-secondary-700 h-full flex flex-col has-expandContainerHeight:min-h-[650px]',
                    {
                        'max-sm:has-openpicker:min-h-svh max-sm:min-h-[99.8svh] sm:has-openpicker:min-h-[79svh]! sm:has-openaddresspicker:min-h-[500px]':
                            enableWideVersion && !fitHeight,
                        'max-sm:min-h-[99svh]!': isEmbedded,
                        'has-openpicker:min-h-[675px]':
                            !enableWideVersion && !fitHeight,
                    },
                )}
            >
                {testnet && (
                    <div className="relative z-20">
                        <div className="absolute -top-1 right-[calc(50%-68px)] bg-warning-foreground py-0.5 px-10 rounded-b-md text-xs scale-75 text-black">
                            {t("TESTNET")}
                        </div>
                    </div>
                )}
                {header}
                <div id={`${id}_body`} className="relative flex-col px-4 h-full min-h-0 flex flex-1">
                    <div className="flex flex-col flex-1 items-start h-full min-h-0 w-full gap-2">
                        {children}
                    </div>
                </div>
                {overlay}
                <div id={`${id}_root`} />
            </div>
        </div>
    );
}

/** The frame and its overlays use the same row, independent of their controls' intrinsic heights. */
export function WidgetHeaderView({
    start,
    end,
}: {
    start?: ReactNode;
    end?: ReactNode;
}) {
    return (
        <div data-widget-header="" className="flex w-full shrink-0 items-center gap-2 px-4 py-2 sm:gap-1 *:h-10">
            <div className="flex min-w-0 flex-1 items-center gap-2 empty:hidden">
                {start}
            </div>
            <div className="ml-auto flex shrink-0 items-center gap-2 empty:hidden sm:gap-1">
                {end}
            </div>
        </div>
    );
}
