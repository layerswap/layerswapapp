import * as React from "react"
import { useRouter } from "next/router"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { Icons } from "@/components/icons"
import { Organization } from "@/lib/layerSwapApiClient"
import { createOrganization, createdOrganizationUrl } from "@/lib/createOrganization"
import { ButtonVariants } from "@/types"
import { useApiCall } from "@/hooks/useApiCall"

export function OrganizationCreateButton({
  newOrganizationName,
  onSubmit,
  className,
  variant,
  children,
}: { newOrganizationName: string, onSubmit: (response: Organization) => void, className?: string, variant?: ButtonVariants, children?: React.ReactNode }) {
  const router = useRouter()

  const { execute, loading } = useApiCall(
    () => createOrganization(newOrganizationName),
    {
      onSuccess: async (response) => {
        if (!response?.data) return
        const organization = response.data
        onSubmit(organization)
        await router.push(createdOrganizationUrl(organization, response.app))
      },
      errorToast: { description: "Your organization was not created. Please try again." },
    }
  )

  return (
    <button
      onClick={() => execute()}
      className={cn(
        buttonVariants({ variant }),
        { "cursor-not-allowed opacity-60": loading },
        className
      )}
      disabled={loading}
    >
      {loading ? (
        <Icons.spinner className="animate-spin" />
      ) : (
        <Icons.add />
      )}
      {children ?? 'New organization'}
    </button>
  )
}
