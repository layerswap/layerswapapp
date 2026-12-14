import { ReactNode } from "react"

export default function ComponentLayout({ children }: { children: ReactNode }) {

    return (
        <div className="flex min-h-[calc(100vh-65px)] flex-col justify-between pt-6">
            {children}
        </div>
    )
}
