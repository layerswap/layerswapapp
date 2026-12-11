import { cn } from "@/lib/utils"
import { buttonVariants } from "./ui/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./ui/card"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { apiClient } from "@/lib/layerSwapApiClient"
import { useState } from "react"
import { Icons } from "./icons"
import { useRouter } from "next/router"
import { useSettingsState } from "@/context/settings"
import { useApiCall } from "@/hooks/useApiCall"

const UpdateOrganizationName = () => {
    const { organization } = useSettingsState()
    const router = useRouter()

    if (!organization) return

    const [organizationName, setOrganizationName] = useState<string>(organization.name)

    const { execute, loading } = useApiCall(
        () => apiClient.UpdateOrganizationNameAsync({
            name: organizationName,
            id: organization.id,
            is_default: organization.is_default,
            logo_url: organization.logo_url,
        }),
        {
            onSuccess: () => router.push(`/organizations/${organizationName}/settings`),
            successToast: { title: "Successful request", description: "Your organization name was updated" },
        }
    )

    return (
        <Card>
            <CardHeader>
                <CardTitle>Organization Name</CardTitle>
                <CardDescription>
                    Update your organization name.
                </CardDescription>
            </CardHeader>
            <CardContent>
                <div className="grid gap-1">
                    <Label className="sr-only" htmlFor="name">
                        Name
                    </Label>
                    <Input
                        value={organizationName}
                        onChange={v => setOrganizationName(v.target.value)}
                        id="name"
                        className="w-full sm:max-w-[400px]"
                        size={100}
                        autoComplete="off"
                    />
                </div>
            </CardContent>
            <CardFooter>
                <button
                    type="submit"
                    className={cn(buttonVariants())}
                    disabled={loading || (organization.name === organizationName)}
                    onClick={() => execute()}
                >
                    {loading && (
                        <Icons.spinner className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    <span>Save</span>
                </button>
            </CardFooter>
        </Card>
    )
}

export default UpdateOrganizationName
