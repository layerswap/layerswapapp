let apiVersion = 'mainnet'

export const setApiVersion = (version: string) => {
    apiVersion = version
}

export const getApiVersion = () => apiVersion

export const isTestnetApi = () => apiVersion === 'testnet' || apiVersion === 'sandbox'
