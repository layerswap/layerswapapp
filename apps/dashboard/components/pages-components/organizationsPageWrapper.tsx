import { HugeiconsIcon } from "@hugeicons/react"
import { Loading03Icon } from "@hugeicons/core-free-icons"
import ComponentLayout from "../component-layout"
import { useRouter } from "next/router"
import { useEffect, useRef, useState } from "react"
import { useAuthState } from "@/context/auth"
import { createdOrganizationUrl } from "@/lib/createOrganization"
import { findDefaultOrganization } from "@/lib/defaultOrganization"
import { apiClient, type App, type Organization } from "@/lib/layerSwapApiClient"
import { useApiCall } from "@/hooks/useApiCall"
import { OrganizationNameStep } from "../organization-name-step"
import { LayerswapMark } from "../icons/LayerswapLogo"

// The page sign-in opens by default: it moves on to the user's organization. A new user has none yet,
// so they name their first one here, or skip and get one named after their email.
const OrganizationsPageWrapper = () => {
    const router = useRouter()
    const { authData, email } = useAuthState()
    const [needsName, setNeedsName] = useState(false)
    const { execute: claimAccount } = useApiCall((token: string) => apiClient.ClaimAgentAccountAsync(token))
    // The session refresh can update auth state again; run once so a new user gets one organization.
    const started = useRef(false)

    const open = async (organization: Organization, app?: App) => { await router.replace(createdOrganizationUrl(organization, app)) }

    useEffect(() => {
        // Wait for the session check; the email may stay unknown if that check fails.
        if (authData === undefined || started.current) return
        started.current = true

        void (async () => {
            try {
                const token = router.query?.claim_token
                if (typeof token === "string" && token && !(await claimAccount(token))) {
                    await router.replace('/organizations/list')
                    return
                }
                const organization = await findDefaultOrganization()
                if (organization) await open(organization)
                else setNeedsName(true)
            } catch (error) {
                console.error('Failed to load organizations:', error)
                router.replace('/organizations/list')
            }
        })()
    }, [authData])

    return (
        <ComponentLayout>
            <div className="container flex flex-1 flex-col items-center justify-center px-4 py-12">
                {needsName ? (
                    <div className="flex w-full max-w-[400px] flex-col items-center">
                        <div className="flex size-16 items-center justify-center rounded-2xl border border-border/60 bg-gradient-to-b from-muted/80 to-muted/30 shadow-sm ring-1 ring-inset ring-background/60">
                            <LayerswapMark className="size-8 text-foreground" />
                        </div>
                        <OrganizationNameStep email={email} onCreated={open} />
                    </div>
                ) : (
                    <HugeiconsIcon icon={Loading03Icon} className="animate-spin" />
                )}
            </div>
        </ComponentLayout>
    )
}

export default OrganizationsPageWrapper
