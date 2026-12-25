import axios from "axios";
import LayerSwapApiClient from "./apiClients/layerSwapApiClient";

export const InitializeAuthInstance = (baseURL?: string) => {

    const instance = axios.create({
        baseURL: baseURL || "",
        headers: {
            "Content-Type": "application/json",
        },
    });

    instance.interceptors.request.use(
        async (config) => {
            const apiKey = LayerSwapApiClient.apiKey

            if (apiKey) {
                config.headers["X-LS-APIKEY"] = apiKey
            } else {
                throw new Error("Api key is not provided")
            }

            return config;
        },
        (error) => {
            return Promise.reject(error);
        }
    );

    return instance;
}

export const InitializeUnauthInstance = (baseURL?: string) => {

    const instance = axios.create({
        baseURL: baseURL || "",
        headers: {
            "Content-Type": "application/json",
        },
    });

    // Read the shared key before yielding, so overlapping requests cannot swap keys.
    instance.interceptors.request.use(
        (config) => {
            const apiKey = LayerSwapApiClient.apiKey
            if (!apiKey) throw new Error("Api key is not provided")
            config.headers["X-LS-APIKEY"] = apiKey
            return config;
        },
        null,
        { synchronous: true }
    );

    return instance;
}


export default InitializeAuthInstance;