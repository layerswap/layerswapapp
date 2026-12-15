import * as React from "react"
import { useRouter } from "next/router"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { Icons } from "@/components/icons"
import { apiClient, Organization } from "@/lib/layerSwapApiClient"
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
    () => apiClient.CreateOrganizationAsync({ name: newOrganizationName }),
    {
      onSuccess: (response) => {
        if (!response?.data) return
        const organization = response.data
        router.reload()
        onSubmit(organization)
        router.push({
          pathname: "/organizations/[organization]",
          query: { organization: organization.name },
        })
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
