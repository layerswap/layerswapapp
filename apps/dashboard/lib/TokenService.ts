import { AuthData } from "../context/auth";


class TokenService {
    private authData: AuthData | undefined
    getAuthData() { return this.authData }
    setAuthData(data: AuthData) { this.authData = data }
    async loadSession() {
        const response = await fetch(`${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/api/auth/session`, { cache: "no-store" })
        if (response.status === 401) { this.authData = undefined; return undefined }
        if (!response.ok) throw new Error("Session unavailable")
        const data = await response.json()
        this.authData = { email: data.email }
        return this.authData
    }
    async removeAuthData() {
        const response = await fetch(`${process.env.NEXT_PUBLIC_APP_BASE_PATH || ""}/api/auth/session`, {
            method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "logout" }) })
        if (!response.ok) throw new Error("Logout failed. Please retry.")
        this.authData = undefined
    }

}

export default new TokenService();
