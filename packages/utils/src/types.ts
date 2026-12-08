export enum AddressSelectionMode {
    // Unambiguous — assign the type directly
    Auto = 'auto',
    // One address spans many networks of this type — user picks networks
    Networks = 'networks',
    // Address format shared with other providers — user disambiguates the type (Starknet, Fuel)
    Overlap = 'overlap',
}

export type AddressNetwork = { name: string; type: string }

export interface AddressUtilsProvider {
    providerName: string,
    supportsNetwork?(network: AddressNetwork): boolean,
    isValidAddress: (props: AddressUtilsProviderProps) => boolean,
    addressFormat?: (props: AddressUtilsProviderProps) => string,
    // The network type this provider validates — used by address classification.
    networkType: string,
    // Human-readable label for the type (e.g. "EVM", "Starknet").
    label: string,
    // How a classified address of this type maps to a network scope.
    selection: AddressSelectionMode,
    // For `Networks` mode: how the default network selection is seeded. Ignored for other selection modes.
    defaultScope?: 'all' | 'primary',
}

export type AddressUtilsProviderProps = {
    address: string,
    network?: AddressNetwork | null,
    providerName?: string
}
