import type { BridgeRoute } from '@/lib/networkSeo/routes'

// The widget has no option to open its picker or change its route once it is on the page, so these press its own
// buttons, as a person would, and the widget keeps everything else the user has set in it.

type Side = 'to' | 'from'

const picker = (widget: HTMLElement, side: Side) => widget.querySelector<HTMLButtonElement>(`[data-attr="${side}-route-picker"] button`)
const holdsNetwork = (widget: HTMLElement, side: Side, name: string) => Boolean(picker(widget, side)?.textContent?.trim().endsWith(name))

// Waits for something the widget shows a moment after a press. Gives up after two seconds.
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
    return new Promise<void>(resolve => {
        function arrive() {
            clearTimeout(timer)
            window.removeEventListener('scrollend', arrive)
            resolve()
        }
        // The timer is for browsers without scrollend, or when there is nothing to scroll.
        const timer = setTimeout(arrive, 1200)
        window.addEventListener('scrollend', arrive)
        widget.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    })
}

// Shows the widget's swap form with this page's network on the given side, swapping the sides if it is on the other.
async function showNetwork(widget: HTMLElement, name: string, direction: Side) {
    // Closes a picker or menu that is already open.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await appears(widget, () => !widget.querySelector('.openpicker'))
    // The widget's other tabs, for exchanges and deposits, do not have both pickers.
    const swapTab = widget.querySelector<HTMLButtonElement>('button[aria-label="Swap"]')
    if (swapTab && !(picker(widget, 'from') && picker(widget, 'to'))) {
        swapTab.click()
        await appears(widget, () => picker(widget, 'from') && picker(widget, 'to'))
    }
    if (holdsNetwork(widget, direction, name) || !holdsNetwork(widget, direction === 'to' ? 'from' : 'to', name)) return
    widget.querySelector<HTMLButtonElement>('[data-ls-action="reverse_direction"]')?.click()
    await appears(widget, () => holdsNetwork(widget, direction, name))
}

// Opens the picker on one side, searches for the token, and presses its row, which also closes the picker.
async function chooseToken(widget: HTMLElement, side: Side, { name, symbol }: BridgeRoute['from']) {
    const chosen = () => picker(widget, side)?.textContent?.trim() === `${symbol}${name}`
    if (chosen()) return true
    const open = picker(widget, side)
    if (!open) return false
    open.click()
    const search = await appears(widget, () => widget.querySelector<HTMLInputElement>('.openpicker input'))
    if (!search) return false
    // React only notices a value set through the browser's own setter. The search goes by the first word of the
    // network's name, so the "X" of X Layer, which matches too much, is left out.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(search, `${symbol} ${name.replace(/^\w /, '')}`)
    search.dispatchEvent(new Event('input', { bubbles: true }))
    const row = () => Array.from(widget.querySelectorAll<HTMLElement>('.openpicker [data-index] p')).find(token => token.textContent === symbol
        && Array.from(token.closest('[data-index]').querySelectorAll('span')).some(network => network.textContent === name))
    if (!await appears(widget, row)) return false
    row()?.click()
    return Boolean(await appears(widget, chosen))
}

// Goes to the widget, then opens its picker for the other side of a transfer to or from this network.
export async function openPicker(name: string, direction: Side) {
    const widget = document.getElementById('transfer-widget')
    if (!widget) return
    await scrollToWidget(widget)
    widget.focus({ preventScroll: true })
    await showNetwork(widget, name, direction)
    picker(widget, direction === 'to' ? 'from' : 'to')?.click()
}

// Goes to the widget and, on the way, chooses the route's two tokens in it, so it is ready on arrival. Skips a side that
// already has its token. False when the widget could not be set, such as when it has not loaded.
export async function chooseRoute(name: string, direction: Side, route: BridgeRoute) {
    const widget = document.getElementById('transfer-widget')
    if (!widget) return false
    // Meanwhile the picker must not move the page, by making the widget taller or by focusing its search.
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
