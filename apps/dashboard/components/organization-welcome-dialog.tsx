import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/router"
import { useSettingsState } from "@/context/settings"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"

export default function OrganizationWelcomeDialog() {
    const router = useRouter()
    const { app } = useSettingsState()
    const [open, setOpen] = useState(false)

    useEffect(() => {
        if (!router.isReady || router.query.welcome !== "1") return
        setOpen(true)
        const { welcome, ...query } = router.query
        void router.replace({ pathname: router.pathname, query }, undefined, { shallow: true })
    }, [router, router.isReady, router.query.welcome])

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader className="pr-8">
                    <DialogTitle className="text-xl">Welcome to Layerswap</DialogTitle>
                    <DialogDescription>Your organization is ready. We’ve created your first app, “{app?.display_name}.”</DialogDescription>
                </DialogHeader>
                <p className="rounded-2xl bg-muted/40 p-4 text-sm text-muted-foreground">You can rename it in Settings and create more apps from your organization’s Apps page.</p>
                <DialogFooter className="sm:justify-between">
                    <Button variant="outline" asChild><Link href="https://docs.layerswap.io/introduction" target="_blank" rel="noreferrer">Read the docs</Link></Button>
                    <Button onClick={() => setOpen(false)}>Get started</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
