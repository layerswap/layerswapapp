import { AuthConnectResponse } from "@/models/LayerSwapAuth";
import axios from "axios";
import { trackRequest } from "./telemetry";

export default class LayerSwapAuthApiClient {
    async getCodeAsync(email: string): Promise<void> {
        await trackRequest("sign_in_code", { method: "email" }, () => axios.post(`${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/api/auth/session`, { action: "code", email }));
    }
    async connectAsync(email: string, code: string): Promise<AuthConnectResponse> {
        return trackRequest("sign_in", { method: "email" }, async () => (await axios.post(`${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/api/auth/session`, { action: "login", email, code })).data);
    }
}
