import type { BridgeRoute } from '@/lib/networkSeo/routes'

// The widget has no API for this, so these click its own buttons.
type Side = 'to' | 'from'

const picker = (widget: HTMLElement, side: Side) => widget.querySelector<HTMLButtonElement>(`[data-attr="${side}-route-picker"] button`)
const holdsNetwork = (widget: HTMLElement, side: Side, name: string) => Boolean(picker(widget, side)?.textContent?.trim().endsWith(name))

function appears<T>(widget: HTMLElement, look: () => T): Promise<T | null> {
    return new Promise(resolve => {
        function check() {
            const found = look()
            if (found) finish(found)
        }
        function finish(found: T | null) {
            observer.disconnect()
            clearTimeout(timer)
            resolve(found)
        }
        const observer = new MutationObserver(check)
        const timer = setTimeout(() => finish(null), 2000)
        observer.observe(widget, { childList: true, subtree: true, characterData: true })
        check()
    })
}

function scrollToWidget(widget: HTMLElement) {
    const { top, bottom } = widget.getBoundingClientRect()
    if (top >= parseFloat(getComputedStyle(widget).scrollMarginTop) && bottom <= window.innerHeight) return Promise.resolve()
    return new Promise<void>(resolve => {
        function arrive() {
            clearTimeout(timer)
            window.removeEventListener('scrollend', arrive)
            resolve()
        }
        const timer = setTimeout(arrive, 1200)
        window.addEventListener('scrollend', arrive)
        widget.scrollIntoView({ behavior: 'smooth' })
    })
}

async function showNetwork(widget: HTMLElement, name: string, direction: Side) {
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await appears(widget, () => !widget.querySelector('.openpicker'))
    const swapTab = widget.querySelector<HTMLButtonElement>('button[aria-label="Swap"]')
    if (swapTab && !(picker(widget, 'from') && picker(widget, 'to'))) {
        swapTab.click()
        await appears(widget, () => picker(widget, 'from') && picker(widget, 'to'))
    }
    if (holdsNetwork(widget, direction, name) || !holdsNetwork(widget, direction === 'to' ? 'from' : 'to', name)) return
    widget.querySelector<HTMLButtonElement>('[data-ls-action="reverse_direction"]')?.click()
    await appears(widget, () => holdsNetwork(widget, direction, name))
}

async function chooseToken(widget: HTMLElement, side: Side, { name, symbol }: BridgeRoute['from']) {
    const chosen = () => picker(widget, side)?.textContent?.trim() === `${symbol}${name}`
    if (chosen()) return true
    const open = picker(widget, side)
    if (!open) return false
    open.click()
    const search = await appears(widget, () => widget.querySelector<HTMLInputElement>('.openpicker input'))
    if (!search) return false
    // React ignores a value that is set directly.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(search, `${symbol} ${name.replace(/^\w /, '')}`)
    search.dispatchEvent(new Event('input', { bubbles: true }))
    const row = () => Array.from(widget.querySelectorAll<HTMLElement>('.openpicker [data-index] p')).find(token => token.textContent === symbol
        && Array.from(token.closest('[data-index]').querySelectorAll('span')).some(network => network.textContent === name))
    if (!await appears(widget, row)) return false
    row()?.click()
    return Boolean(await appears(widget, chosen))
}

export async function openPicker(name: string, direction: Side) {
    const widget = document.getElementById('transfer-widget')
    if (!widget) return
    await scrollToWidget(widget)
    widget.focus({ preventScroll: true })
    await showNetwork(widget, name, direction)
    picker(widget, direction === 'to' ? 'from' : 'to')?.click()
}

let lastChoice = Promise.resolve(false)
export function chooseRoute(name: string, direction: Side, route: BridgeRoute) {
    const choose = () => setRoute(name, direction, route)
    return lastChoice = lastChoice.then(choose, choose)
}

async function setRoute(name: string, direction: Side, route: BridgeRoute) {
    const widget = document.getElementById('transfer-widget')
    if (!widget) return false
    widget.style.height = `${widget.offsetHeight}px`
    widget.style.overflow = 'hidden'
    widget.inert = true
    scrollToWidget(widget).then(() => widget.focus({ preventScroll: true }))
    const other = direction === 'to' ? 'from' : 'to'
    await showNetwork(widget, name, direction)
    const done = await chooseToken(widget, other, route[other]) && await chooseToken(widget, direction, route[direction])
    widget.style.height = widget.style.overflow = ''
    widget.inert = false
    return done
}
