import type { AvailableSourceNetworkTypes, ImtblPassportConfig, ThemeData, WalletConnectConfig } from "@layerswap/widget-types"
import { getApiVersion, isTestnetApi, LAYERSWAP_API_URL, LAYERSWAP_API_KEYS, setApiVersion } from "@layerswap/utils"

class WalletsConfigs {
    /**
     * @deprecated Pass `walletConnectConfigs` directly to the wallet provider factory
     * (e.g. `createEVMProvider({ walletConnectConfigs })`). This static config will be removed soon.
     */
    static WalletConnectConfig: WalletConnectConfig = {
            projectId: '28168903b2d30c75e5f7f2d71902581b',
            name: 'Layerswap',
            description: 'Layerswap App',
            url: 'https://layerswap.io/app/',
            icons: ['https://www.layerswap.io/app/symbol.png']
        }
    /**
     * @deprecated Pass `imtblPassportConfig` to `createImmutablePassportProvider({ imtblPassportConfig })`.
     */
    static ImtblPassportConfig: ImtblPassportConfig | undefined = {
            publishableKey: "",
            clientId: "",
            redirectUri: "",
            logoutRedirectUri: ""
        }
}

export default class AppSettings extends WalletsConfigs {
    /** @deprecated Use `isTestnetApi()` from `@layerswap/utils`. */
    static isTestnet(): boolean {
        return isTestnetApi()
    }

    static get ApiVersion(): string {
        return getApiVersion()
    }
    static set ApiVersion(version: string) {
        setApiVersion(version)
    }
    static ExplorerURl: string = `https://www.layerswap.io/explorer/`
    static LayerswapApiUri?: string = LAYERSWAP_API_URL
    static ResourseStorageUrl: string = 'https://prodlslayerswapbridgesa.blob.core.windows.net/'
    static TelegramLogConfigs = {
        feedback_token: '',
        feedback_chat_id: '',
        error_token: '',
        error_chat_id: ''
    }
    static LayerswapApiKeys: {
        [key: string]: string
    } = { ...LAYERSWAP_API_KEYS }
    static ThemeData?: ThemeData | null
    static AvailableSourceNetworkTypes?: AvailableSourceNetworkTypes
}
