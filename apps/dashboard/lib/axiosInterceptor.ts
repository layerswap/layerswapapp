import axios from "axios";
import { SessionExpiredError } from './Errors/SessionExpiredError';

export const InitializeInstance = () => {
    const instance = axios.create({ headers: { "Content-Type": "application/json" } });
    instance.interceptors.response.use(res => res, error => {
        if (error?.response?.status === 401) return Promise.reject(new SessionExpiredError());
        return Promise.reject(error);
    });
    return instance;
};
export default InitializeInstance;
