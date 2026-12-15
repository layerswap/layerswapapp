import Link from "next/link"

import { Organization } from "@/lib/layerSwapApiClient"
import { SmartAvatar } from "./ui/smart-avatar"
import { ListItemSkeleton } from "./ui/list-item-skeleton"

interface OrganizationItemProps {
  organization: Pick<Organization, "name" | 'logo_url'>
}

export function OrganizationItem({ organization }: OrganizationItemProps) {
  return (
    <div className="flex items-center justify-between p-4">
      <Link href={{
        pathname: "/organizations/[organization]",
        query: { organization: organization.name }
      }}
        className='flex min-w-0 items-center font-semibold hover:underline text-sm'>
        <SmartAvatar
          src={organization.logo_url}
          seed={organization.name}
          className="mr-2 shrink-0"
        />
        <span className="truncate">{organization.name}</span>
      </Link>
    </div>
  )
}

OrganizationItem.Skeleton = ListItemSkeleton
