import { JSDOM } from 'jsdom'

export function createTestDom(...windowProperties) {
    const { window } = new JSDOM('<div id="root"></div>', { url: 'https://widget.test' })
    const globals = { window, document: window.document, IS_REACT_ACT_ENVIRONMENT: true }
    for (const key of windowProperties) {
        globals[key] = window[key]
    }

    const previous = new Map()
    for (const [key, value] of Object.entries(globals)) {
        previous.set(key, Object.getOwnPropertyDescriptor(globalThis, key))
        Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
    }

    return {
        container: window.document.getElementById('root'),
        cleanup() {
            window.close()
            for (const [key, descriptor] of previous) {
                if (descriptor) {
                    Object.defineProperty(globalThis, key, descriptor)
                } else {
                    delete globalThis[key]
                }
            }
        },
    }
}
