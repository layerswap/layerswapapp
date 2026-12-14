import { OrganziationCreateForm } from "../organization-create-form"
import { ThemeToggle } from "../theme-toggle"

const CreateOrganizationPage = () => {

    return (
        <div className="container flex h-[calc(100vh-65px)] w-screen flex-col items-center justify-center">
            <div className={"absolute right-4 top-4 md:right-8 md:top-8"}>
                <ThemeToggle />
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-center">
                Create an organization
            </h1>
            <OrganziationCreateForm />

        </div>
    )
}

export default CreateOrganizationPage