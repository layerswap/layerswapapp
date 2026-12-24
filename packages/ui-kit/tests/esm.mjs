import { registerHooks } from 'node:module'
import { extname } from 'node:path'
import { existsSync } from 'node:fs'

// The published files target bundlers, which resolve extensionless ESM imports.
registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith('.') && !extname(specifier) && context.parentURL?.includes('/dist/esm/')) {
            for (const suffix of ['.js', '/index.js']) {
                const url = new URL(`${specifier}${suffix}`, context.parentURL)
                if (existsSync(url)) return nextResolve(url.href, context)
            }
        }
        return nextResolve(specifier, context)
    },
})
