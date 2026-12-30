import { useTranslation } from "../lib/localization"
import { FC, type ReactNode } from "react";
import type { WalletModalConnector } from "@layerswap/wallet-core/types";
import { Download, ScanLine } from "lucide-react";
import { ImageWithFallback } from "../common/ImageWithFallback";
import WalletIcon from "../icons/WalletIcon";

export const InstalledExtensionNotFound: FC<{
    selectedConnector: WalletModalConnector | undefined,
    onConnect: (connector: WalletModalConnector) => void
    brandMark?: ReactNode
}> = ({ selectedConnector, onConnect, brandMark }) => {
    const t = useTranslation();
    const connectorIconSrc = selectedConnector?.icon
    return <div className='w-full h-full flex flex-col justify-between'>
        <div className="flex grow items-center justify-center">
            <div className="flex-col flex items-center gap-4">
                <div className="flex items-center gap-2">
                    <div className="p-3 bg-secondary-700 rounded-lg">
                        {brandMark}
                    </div>
                    <div className="w-8 border-t border-dashed border-secondary-400" />
                    <div className="p-3 bg-secondary-700 rounded-lg">
                        {connectorIconSrc ? (
                            <ImageWithFallback
                                src={connectorIconSrc}
                                alt={selectedConnector?.name || ''}
                                width="44"
                                height="44"
                                className="w-11 h-11 object-contain"
                            />
                        ) : (
                            <WalletIcon className="w-11 h-11" />
                        )}
                    </div>
                </div>
                <div className="text-center">
                    <p className="text-base font-medium text-primary-text">{selectedConnector?.name} {t("not detected")}</p>
                    <p className="text-sm font-normal text-secondary-text mt-1">
                        {selectedConnector?.hasBrowserExtension ? t("Install the extension or connect with your phone") : t("Install the extension to continue")}
                    </p>
                </div>
            </div>
        </div>
        <div className="flex flex-col gap-2 w-full">
            {selectedConnector && selectedConnector.hasBrowserExtension && (
                <button
                    type="button"
                    onClick={() => { onConnect({ ...selectedConnector, showQrCode: true }) }}
                    className="flex items-center justify-center gap-2 w-full text-primary-text bg-secondary-300 hover:bg-secondary-400 p-3.5 rounded-xl text-sm font-medium transition duration-200 ease-in-out hover:brightness-125 cursor-pointer"
                >
                    <ScanLine className="w-4 h-4" />
                    <span>{t("Connect with your phone")}</span>
                </button>
            )}
            {selectedConnector?.installUrl && (
                <button
                    type="button"
                    onClick={() => {
                        window.open(selectedConnector.installUrl, '_blank', 'noopener,noreferrer');
                    }}
                    className="flex items-center justify-center gap-2 w-full text-secondary-text hover:text-primary-text p-3.5 rounded-xl text-sm font-medium transition duration-200 ease-in-out cursor-pointer"
                >
                    <Download className="w-4 h-4" />
                    <span>{t("Install")} {selectedConnector?.name}</span>
                </button>
            )}
        </div>
    </div>
}
