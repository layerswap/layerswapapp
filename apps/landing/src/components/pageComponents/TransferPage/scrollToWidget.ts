export async function scrollToWidget() {
    const widget = document.getElementById('transfer-widget')
    if (!widget) return
    const { top, bottom } = widget.getBoundingClientRect()
    if (top < parseFloat(getComputedStyle(widget).scrollMarginTop) || bottom > window.innerHeight) {
        widget.scrollIntoView({ behavior: 'smooth' })
        await Promise.race([
            new Promise(resolve => window.addEventListener('scrollend', resolve, { once: true })),
            new Promise(resolve => setTimeout(resolve, 1200)),
        ])
    }
    widget.focus({ preventScroll: true })
}
