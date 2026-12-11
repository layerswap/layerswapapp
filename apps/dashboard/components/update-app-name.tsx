import { cn } from "@/lib/utils"
import { ButtonContent, buttonVariants } from "./ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./ui/card"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { Switch } from "./ui/switch"
import { apiClient } from "@/lib/layerSwapApiClient"
import { useState } from "react"
import { useRouter } from "next/router"
import { useSettingsState } from "@/context/settings"
import { useApiCall } from "@/hooks/useApiCall"

const useAppUpdate = (successDescription: string) => {
    const { app, organization } = useSettingsState()
    const router = useRouter()

    const { execute, loading } = useApiCall(
        async (updateData: { display_name: string; is_wallet: boolean }) => {
            if (!app || !organization) throw new Error("App or organization missing")
            return apiClient.UpdateAppNameAsync(updateData, organization.id, app.id)
        },
        {
            onSuccess: (_result, updateData) => {
                if (!organization) return
                router.push({
                    pathname: "/organizations/[organization]/[app]/settings",
                    query: { organization: organization.name, app: updateData.display_name },
                })
            },
            successToast: { title: "Successful request", description: successDescription },
        }
    )

    return { app, organization, loading, updateApp: execute }
}

const UpdateAppName = () => {
    const { app, organization, loading, updateApp } = useAppUpdate("Your app name was updated")
    const [appName, setAppName] = useState<string | undefined>(app?.display_name)

    if (!app || !organization) return

    return (
        <Card>
            <CardHeader>
                <CardTitle>App Name</CardTitle>
                <CardDescription>
                    Use the name of the product or service you’re integrating with Layerswap.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid gap-1">
                    <Label className="sr-only" htmlFor="name">
                        Name
                    </Label>
                    <Input
                        value={appName}
                        onChange={v => setAppName(v.target.value)}
                        id="name"
                        className="w-full sm:max-w-[400px]"
                        size={100}
                        autoComplete="off"
                    />
                </div>
            </CardContent>
            <CardFooter>
                <p className="mr-auto text-sm text-muted-foreground">Renaming changes this app’s dashboard URL.</p>
                <button
                    type="submit"
                    className={cn(buttonVariants())}
                    disabled={loading || (app.display_name === appName)}
                    aria-busy={loading}
                    onClick={() => updateApp({
                        display_name: appName ?? app.display_name,
                        is_wallet: app.is_wallet,
                    })}
                >
                    <ButtonContent loading={loading}>Save</ButtonContent>
                </button>
            </CardFooter>
        </Card>
    )
}

const UpdateAppWalletIntegration = () => {
    const { app, organization, loading, updateApp } = useAppUpdate("Your wallet integration setting was updated")
    const [isWallet, setIsWallet] = useState(app?.is_wallet)

    if (!app || !organization) return

    return (
        <Card>
            <CardHeader>
                <CardTitle>Wallet Integration</CardTitle>
                <CardDescription>
                    Configure how your app appears when users are redirected from your application to Layerswap with pre-filled wallet addresses.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex items-center justify-between gap-4">
                    <span id="wallet-integration-label" className="text-sm font-medium">Enable wallet integration branding</span>
                    <Switch checked={isWallet} onCheckedChange={setIsWallet} id="is-wallet" type="button" aria-labelledby="wallet-integration-label" className="after:hidden" />
                </div>
                <div className="mt-3 p-3 bg-muted rounded-md">
                    <p className="text-sm text-muted-foreground">
                        When enabled, users redirected to Layerswap from your app with pre-filled addresses will see
                        &quot;Autofilled by {app.display_name}&quot; with your app&apos;s logo next to the address field.
                    </p>
                    <p className="text-sm text-muted-foreground mt-2">
                        <strong>Use case:</strong> Enable this if your app redirects users to Layerswap with wallet addresses
                        in the URL query parameters (e.g., ?destAddress=0x123...).
                    </p>
                </div>
            </CardContent>
            <CardFooter>
                <button
                    type="submit"
                    className={cn(buttonVariants())}
                    disabled={loading || (app.is_wallet === isWallet)}
                    aria-busy={loading}
                    onClick={() => updateApp({
                        display_name: app.display_name,
                        is_wallet: isWallet ?? false,
                    })}
                >
                    <ButtonContent loading={loading}>Save</ButtonContent>
                </button>
            </CardFooter>
        </Card>
    )
}

export { UpdateAppWalletIntegration }

export default UpdateAppName
