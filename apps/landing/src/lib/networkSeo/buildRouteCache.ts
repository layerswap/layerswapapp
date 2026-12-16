import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import type { CatalogueRoute } from './catalogue'

type Snapshot = { checkedAt: string; matches: CatalogueRoute[] }
const maxAge = 60 * 60 * 1000

function cachePath(configuration: string, endpoint: string) {
    // Neither credentials nor endpoint query strings appear in filenames.
    const key = createHash('sha256').update(`${configuration}\0${endpoint}`).digest('hex')
    return resolve(process.env.NETWORK_SEO_BUILD_CACHE_DIR || '.next/cache/network-seo/routes-v1', `${key}.json`)
}

export async function readBuildRouteCache(configuration: string, endpoint: string): Promise<Snapshot | undefined> {
    try {
        const snapshot = JSON.parse(await readFile(cachePath(configuration, endpoint), 'utf8'))
        if (typeof snapshot?.checkedAt !== 'string') return undefined
        const age = Date.now() - Date.parse(snapshot.checkedAt)
        if (!Number.isFinite(age) || age < 0 || age >= maxAge || !Array.isArray(snapshot.matches)) return undefined
        return snapshot
    } catch {
        // Missing/corrupt/unreadable cache files are misses, never empty routes.
        return undefined
    }
}

export async function writeBuildRouteCache(configuration: string, endpoint: string, snapshot: Snapshot) {
    const path = cachePath(configuration, endpoint)
    const temporary = `${path}.${randomUUID()}.tmp`
    try {
        await mkdir(dirname(path), { recursive: true })
        // Persist only the verified identifiers, statuses, groups and ranks used for examples.
        const matches = snapshot.matches.map(({ name, source_rank, destination_rank, tokens }) => ({
            name, source_rank, destination_rank,
            tokens: tokens.map(({ symbol, status, group, source_rank, destination_rank }) => ({ symbol, status, group, source_rank, destination_rank })),
        }))
        await writeFile(temporary, JSON.stringify({ checkedAt: snapshot.checkedAt, matches }), { mode: 0o600 })
        await rename(temporary, path)
    } catch {
        console.warn('[network-seo] Could not save build route cache; the next build will fetch routes again')
    } finally {
        await rm(temporary, { force: true }).catch(() => undefined)
    }
}
