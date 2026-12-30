import { useTranslation } from "../lib/localization"
import { type InternalConnector } from '@layerswap/widget-types';
import { ButtonHTMLAttributes, DetailedHTMLProps, FC } from "react";
import type { WalletModalConnector } from "@layerswap/wallet-core/types";
import { Loader } from "lucide-react";
import { ImageWithFallback } from "../common/ImageWithFallback";
import WalletIcon from "../icons/WalletIcon";

type Connector = DetailedHTMLProps<ButtonHTMLAttributes<HTMLButtonElement>, HTMLButtonElement> & {
    connector: InternalConnector,
    connectingConnector?: WalletModalConnector
    isRecent?: boolean
    onClick: () => void
    isProviderReady?: boolean
}

const Connector: FC<Connector> = ({ connector, connectingConnector, onClick, isRecent, isProviderReady = true, ...props }) => {
    const t = useTranslation();
    const connectorName = connector?.name

    const iconSrc = connector.icon
    const isLoading = connectingConnector?.name === connectorName
    const isInstalled = connector.type === 'injected' && !connector.isLoadable

    return (
        <>
            <button
                type="button"
                disabled={!!connectingConnector || !isProviderReady}
                className="w-full h-fit flex items-center justify-between bg-secondary-500 hover:bg-secondary-400 transition-colors duration-200 rounded-xl p-3 disabled:opacity-50 disabled:cursor-not-allowed"
                onClick={onClick}
                {...props}
            >
                <div className="flex gap-2.5 items-center font-medium w-full">
                    <div className="w-11 shrink-0">
                        {iconSrc ? (
                            <ImageWithFallback
                                src={iconSrc}
                                alt={connectorName}
                                width="44"
                                height="44"
                                className="w-11 h-11 p-0.5 rounded-[10px] bg-secondary-800 object-contain"
                            />
                        ) : (
                            <WalletIcon className="w-11 h-11 p-0.5 rounded-[10px] bg-secondary-800" />
                        )}
                    </div>
                    <div className='flex flex-col items-start justify-center col-start-2 col-span-3 min-h-[40px] truncate'>

                        <p className='text-base text-left truncate w-full'>{connectorName}</p>
                        {
                            isInstalled && !isRecent &&
                            <p className='text-xs text-secondary-text font-medium'>{t("Installed")}</p>
                        }
                        {
                            isRecent &&
                            <p className='text-xs text-primary-buttonTextColor font-semibold bg-primary-700 px-1 py-0.5 rounded-md'>{t("Recent")}</p>
                        }
                        {
                            connector.isMultiChain && !isRecent && !isInstalled &&
                            <p className='text-xs text-secondary-text font-medium'>{t("Multichain")}</p>
                        }
                    </div>
                    {
                        isLoading &&
                        <div className='absolute right-0 bg-secondary-800 rounded-lg p-1'>
                            <Loader className='h-4 w-4 animate-spin' />
                        </div>
                    }
                </div>
            </button>
        </>
    )
}

export default Connector
