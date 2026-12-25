import { useEffect, useRef } from 'react'

export default function useDepositReveal() {
    const containerRef = useRef<HTMLElement>(null)

    useEffect(() => {
        const container = containerRef.current
        if (
            !container ||
            !('IntersectionObserver' in window) ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            return
        }

        // Only hide sections below the viewport so content already on screen stays visible.
        const observer = new IntersectionObserver(entries => {
            for (const entry of entries) {
                if (!entry.isIntersecting && entry.boundingClientRect.top > 0) {
                    entry.target.setAttribute('data-deposit-reveal', 'pending')
                    continue
                }

                entry.target.setAttribute('data-deposit-reveal', 'visible')
                observer.unobserve(entry.target)
            }
        })

        container.querySelectorAll('[data-deposit-reveal]').forEach(section => observer.observe(section))
        return () => observer.disconnect()
    }, [])

    return containerRef
}
