export type {
    WalletConnectionStore,
    WalletConnectionService,
    WalletProviderStoreRegistry,
    WalletProviderDescriptor,
    WalletProviderEntry,
    WalletProviderCapabilities,
    WalletConnectionProviderProps,
    WalletConnectionProvider,
    EnsureWalletChainOptions,
    MultiStepHandler,
    SelectAccountProps,
    AccountIdentity,
    RequestAdditionalConnectorsParams,
    RequestAdditionalConnectorsResult,
} from "@/types/wallet";
export { isWalletProviderDescriptor } from "@/types/wallet";

export type {
    WalletModalConnector,
    WalletWrapperProps,
    WalletInitContext,
    WalletWrapper,
    WalletProvider,
    WalletProviderModule,
    BaseWalletProviderConfig,
} from "@/types/provider";
