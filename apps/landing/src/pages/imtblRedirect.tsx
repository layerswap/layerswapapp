import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { immutablePassportConfig } from '@/lib/widgetConfig'

export default function ImtblRedirectPage() {
    const callback = useRef<Promise<void> | null>(null)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (!immutablePassportConfig) {
            setFailed(true)
            return
        }

        let active = true
        // Consume an OAuth callback only once, including Strict Mode's effect replay.
        callback.current ??= import('@layerswap/wallet-imtbl-passport').then(({ imtblPassportLoginCallback }) => (
            imtblPassportLoginCallback(immutablePassportConfig)
        ))
        callback.current.catch(() => {
            if (active) setFailed(true)
        })
        return () => { active = false }
    }, [])

    return (
        <div className="p-6 text-primary-text" role={failed ? 'alert' : 'status'}>
            {failed ? (
                <p>Unable to complete wallet sign-in. <Link href="/" className="underline">Return to Layerswap</Link> and try again.</p>
            ) : <p>Completing wallet sign-in…</p>}
        </div>
    )
}
