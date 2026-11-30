import type { AvailableSourceNetworkTypes, ThemeData } from "@layerswap/widget-types"
import { getApiVersion, isTestnetApi, setApiVersion } from "@layerswap/utils"

class WalletsConfigs {
    /**
     * @deprecated Pass `walletConnectConfigs` directly to the wallet provider factory
     * (e.g. `createEVMProvider({ walletConnectConfigs })`). This static config will be removed soon.
     */
    static WalletConnectConfig: {
        projectId: string
        name: string
        description: string
        url: string
        icons: string[]
    } = {
            projectId: '28168903b2d30c75e5f7f2d71902581b',
            name: 'Layerswap',
            description: 'Layerswap App',
            url: 'https://layerswap.io/app/',
            icons: ['https://www.layerswap.io/app/symbol.png']
        }
    /**
     * @deprecated Pass `imtblPassportConfig` to `createImmutablePassportProvider({ imtblPassportConfig })`.
     */
    static ImtblPassportConfig: {
        publishableKey: string,
        clientId: string,
        redirectUri: string,
        logoutRedirectUri: string
    } | undefined = {
            publishableKey: "",
            clientId: "",
            redirectUri: "",
            logoutRedirectUri: ""
        }
}

export default class AppSettings extends WalletsConfigs {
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
    static LayerswapApiUri?: string = 'https://api.layerswap.io'
    static ResourseStorageUrl: string = 'https://prodlslayerswapbridgesa.blob.core.windows.net/'
    static TelegramLogConfigs = {
        feedback_token: '',
        feedback_chat_id: '',
        error_token: '',
        error_chat_id: ''
    }
    static LayerswapApiKeys: {
        [key: string]: string
    } = {
            'mainnet': 'NDBxG+aon6WlbgIA2LfwmcbLU52qUL9qTnztTuTRPNSohf/VnxXpRaJlA5uLSQVqP8YGIiy/0mz+mMeZhLY4/Q',
            'testnet': 'Dz1jVir9WUD0gBWoGbOmS1oe5K4985SGptaZXjF4z9VVrvO5nC9q55h8TE/3CIESRxWdYVpPnz/H2BogL2eG+A'
        }
    static ThemeData?: ThemeData | null
    static AvailableSourceNetworkTypes?: AvailableSourceNetworkTypes
}
