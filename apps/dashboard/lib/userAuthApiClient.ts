import { AuthConnectResponse } from "@/models/LayerSwapAuth";
import axios from "axios";
import { trackRequest } from "./telemetry";
import { cooldownSeconds } from "./codeCooldown";

export default class LayerSwapAuthApiClient {
    async getCodeAsync(email: string) {
        try {
            const response = await trackRequest("sign_in_code", { method: "email" }, () => axios.post(`${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/api/auth/session`, { action: "code", email }));
            return { limited: false, seconds: cooldownSeconds(response.data?.retry_after_seconds) };
        } catch (error) {
            if (axios.isAxiosError(error) && error.response?.status === 429) {
                return { limited: true, seconds: cooldownSeconds(error.response.data?.retry_after_seconds) };
            }
            throw error;
        }
    }
    async connectAsync(email: string, code: string): Promise<AuthConnectResponse> {
        return trackRequest("sign_in", { method: "email" }, async () => (await axios.post(`${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/api/auth/session`, { action: "login", email, code })).data);
    }
}
