import * as React from "react"

import { cn } from "@/lib/utils"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useState } from "react"
import { OrganizationCreateButton } from "./organization-create-button"

interface UserAuthFormProps extends React.HTMLAttributes<HTMLDivElement> { }

export function OrganziationCreateForm({ className, ...props }: UserAuthFormProps) {
    const [organizationName, setOrganizationName] = useState('')

    return (
        <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px] mt-4">
            <div className={cn("grid gap-6", className)} {...props}>
                <div className="grid gap-3">
                    <div className="grid gap-1">
                        <Label className="sr-only" htmlFor="email">
                            Organization
                        </Label>
                        <Input
                            id="organization"
                            placeholder="Your organization"
                            type="text"
                            autoCapitalize="none"
                            autoComplete="none"
                            autoCorrect="off"
                            onChange={(v) => setOrganizationName(v.target.value)}
                        />
                    </div>
                    <OrganizationCreateButton newOrganizationName={organizationName} onSubmit={() => {}}>
                        Create organization
                    </OrganizationCreateButton>
                </div>
            </div>
        </div>
    )
}
