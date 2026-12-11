import { AuthConnectResponse } from "@/models/LayerSwapAuth";
import axios from "axios";

export default class LayerSwapAuthApiClient {
    async getCodeAsync(email: string): Promise<void> {
        await axios.post(`${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/api/auth/session`, { action: "code", email });
    }
    async connectAsync(email: string, code: string): Promise<AuthConnectResponse> {
        return (await axios.post(`${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/api/auth/session`, { action: "login", email, code })).data;
    }
}
