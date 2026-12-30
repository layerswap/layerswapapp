import assert from 'node:assert/strict'

// Run against `next start`, a preview deployment, or production after release.
// No browser JavaScript is executed: these checks inspect the crawler's HTML.
const base = process.env.SEO_BASE_URL || 'http://localhost:3000'
const origin = 'https://layerswap.io'
const networks = [
    { slug: 'starknet', name: 'Starknet' },
    { slug: 'fuel', name: 'Fuel' },
]
const guideSlugs = ['starknet', 'solana', 'ton', 'sei']
const maxHtmlBytes = 500_000

async function get(path) {
    return fetch(new URL(path, base), { redirect: 'manual', signal: AbortSignal.timeout(60_000) })
}

function tags(html, name) {
    return [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'gi'))].map(([tag]) => (
        Object.fromEntries([...tag.matchAll(/([\w:-]+)="([^"]*)"/g)].map(([, key, value]) => [key, value]))
    ))
}

function withoutScripts(html) {
    return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '')
}

function textContent(html) {
    return html.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim()
}

function visibleText(html) {
    const entities = { amp: '&', lt: '<', gt: '>', quot: '"', '#x27': "'" }
    return textContent(html).replace(/&(amp|lt|gt|quot|#x27);/g, (_, name) => entities[name])
}

function checkStructuredData(html, path) {
    const items = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].flatMap(([, json]) => {
        const data = JSON.parse(json)
        assert.equal(data['@context'], 'https://schema.org', `${path}: structured data uses schema.org`)
        return data['@graph'] ?? [data]
    })
    const only = (type) => {
        const matches = items.filter((item) => item['@type'] === type)
        assert.equal(matches.length, 1, `${path}: exactly one ${type}`)
        return matches[0]
    }
    assert.ok(only('Organization').sameAs.length > 0, `${path}: Organization has sameAs links`)
    if (!path.startsWith('/transfer/')) return
    const crumbs = only('BreadcrumbList').itemListElement
    assert.deepEqual(crumbs.map(({ position }) => position), crumbs.map((_, index) => index + 1), `${path}: breadcrumb positions are in order`)
    assert.equal(crumbs.at(-1).item, `${origin}${path}`, `${path}: breadcrumb ends at this page`)
    const main = withoutScripts(html).match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)[1]
    const questions = [...main.matchAll(/<button\b[^>]*aria-expanded=[^>]*>([\s\S]*?)<\/button>/gi)].map(([, question]) => visibleText(question))
    const answers = [...main.matchAll(/<div\b[^>]*role="region"[^>]*>([\s\S]*?)<\/div>/gi)].map(([, answer]) => visibleText(answer))
    assert.deepEqual(only('FAQPage').mainEntity.map(({ name, acceptedAnswer }) => [name, acceptedAnswer.text]),
        questions.map((question, index) => [question, answers[index]]), `${path}: FAQPage matches the visible FAQ`)
}

function checkCanonical(html, path) {
    const links = tags(html, 'link').filter((tag) => tag.rel === 'canonical')
    assert.equal(links.length, 1, `${path}: exactly one canonical`)
    assert.equal(links[0].href, `${origin}${path}`, `${path}: canonical is the indexable URL`)
    assert.ok(!tags(html, 'meta').some((tag) => /^(robots|googlebot)$/i.test(tag.name || '') && /noindex/i.test(tag.content)), `${path}: page allows indexing`)
}

function checkGuideHtml(html, path) {
    assert.ok(Buffer.byteLength(html) < maxHtmlBytes, `${path}: HTML is under ${maxHtmlBytes} bytes`)
    const body = withoutScripts(html)
    const headings = [...body.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)]
    assert.ok(headings.length > 0 && headings.every(([, heading]) => textContent(heading)), `${path}: headings are in initial HTML`)
    const main = body.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]
    assert.ok(main, `${path}: guide content is in initial HTML`)
    assert.doesNotMatch(main, /style="[^"]*opacity:\s*0(?:[;"\s])/i, `${path}: guide content is not initially transparent`)
    for (const link of tags(main, 'a')) {
        assert.equal(link.href, link.href?.trim(), `${path}: guide links have no surrounding whitespace`)
    }
    const questions = tags(main, 'button').filter((tag) => tag['aria-expanded'] !== undefined)
    const answers = [...main.matchAll(/<div\b[^>]*role="region"[^>]*>([\s\S]*?)<\/div>/gi)]
    assert.ok(questions.length > 0, `${path}: FAQ questions are in initial HTML`)
    assert.equal(answers.length, questions.length, `${path}: every FAQ has an answer panel`)
    for (const [, answer] of answers) {
        assert.ok(textContent(answer).length > 0, `${path}: FAQ answer text is present without clicking or JavaScript`)
    }
}

const sitemapResponse = await get('/sitemap.xml')
assert.equal(sitemapResponse.status, 200, 'sitemap returns 200')
assert.match(sitemapResponse.headers.get('content-type'), /application\/xml/, 'sitemap is XML')
const sitemap = await sitemapResponse.text()
assert.match(sitemap, /<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/)
const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url)
assert.equal(new Set(urls).size, urls.length, 'no duplicate sitemap URLs')
for (const path of ['/', '/help', ...guideSlugs.map((slug) => `/transfer/${slug}`)]) {
    assert.ok(urls.includes(`${origin}${path}`), `${path}: in sitemap`)
}
const lastmods = [...sitemap.matchAll(/<\/loc><lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)].map(([, date]) => date)
assert.equal(lastmods.length, urls.length, 'every sitemap URL has a lastmod date')
assert.ok(lastmods.every((date) => Date.parse(date) <= Date.now()), 'no lastmod is in the future')
const titles = new Set()
const descriptions = new Set()
const socialImages = new Set()
for (const url of urls) {
    assert.equal(new URL(url).origin, origin, 'sitemap uses the canonical host')
    assert.equal(new URL(url).search, '', 'sitemap excludes app/query variants')
    const path = new URL(url).pathname
    const response = await get(path)
    assert.equal(response.status, 200, `${path}: sitemap target returns 200 without redirecting`)
    assert.ok(!/noindex/i.test(response.headers.get('x-robots-tag') || ''), `${path}: no noindex header`)
    const html = await response.text()
    checkCanonical(html, path)
    checkStructuredData(html, path)
    const title = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]
    const meta = tags(html, 'meta')
    const description = meta.find((tag) => tag.name === 'description')?.content
    assert.ok(title && !titles.has(title), `${path}: nonempty, unique title`)
    assert.ok(description && !descriptions.has(description), `${path}: nonempty, unique description`)
    titles.add(title)
    descriptions.add(description)
    for (const property of ['og:url', 'twitter:url']) {
        assert.ok(meta.some((tag) => (tag.property || tag.name) === property && tag.content === `${origin}${path}`), `${path}: ${property} matches canonical`)
    }
    for (const property of ['og:image', 'twitter:image']) {
        const image = new URL(meta.find((tag) => (tag.property || tag.name) === property)?.content)
        assert.equal(image.origin, origin, `${path}: ${property} uses canonical host`)
        assert.ok(!image.pathname.includes('//'), `${path}: ${property} has no duplicate slashes`)
        socialImages.add(image.pathname + image.search)
    }
    if (path.startsWith('/transfer/')) checkGuideHtml(html, path)
}

for (const image of socialImages) {
    const response = await get(image)
    assert.equal(response.status, 200, `${image}: social image returns 200 without redirecting`)
    assert.match(response.headers.get('content-type'), /^image\//, `${image}: valid image response`)
    await response.body.cancel()
}

const robotsResponse = await get('/robots.txt')
assert.equal(robotsResponse.status, 200)
assert.match(await robotsResponse.text(), /sitemap:\s*https:\/\/layerswap\.io\/sitemap\.xml/i)

for (const { slug, name } of networks) {
    const path = `/transfer/${slug}`
    const available = urls.includes(`${origin}${path}`)
    const response = await get(path)
    assert.equal(response.status, 200, `${path}: returns 200`)
    const html = await response.text()
    checkGuideHtml(html, path)
    const bodyWithoutScripts = withoutScripts(html)
    assert.ok(new RegExp(`<title\\b[^>]*>${name} Bridge`).test(html), `${path}: network-specific title`)
    assert.ok(bodyWithoutScripts.includes(`How to bridge to ${name}</h2>`), `${path}: guide content in initial HTML`)
    assert.ok(bodyWithoutScripts.includes(`How do I bridge to ${name} with Layerswap?`), `${path}: FAQ questions in initial HTML`)
    assert.ok([...bodyWithoutScripts.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].some(([, heading]) => textContent(heading) === (available ? `Bridge to ${name}` : `${name} bridge`)), `${path}: network heading in initial HTML`)
    if (available) assert.ok(tags(bodyWithoutScripts.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)[1], 'a').some(({ href }) => href?.startsWith('/transfer/') && href !== path && urls.includes(`${origin}${href}`)), `${path}: links to another network page`)
    const trackedResponse = await get(`${path}?utm_source=seo-check`)
    assert.equal(trackedResponse.status, 200, `${path}: tracking query preserves guide`)
    checkCanonical(await trackedResponse.text(), path)
    const legacy = await get(`/bridge/${slug}`)
    assert.equal(legacy.status, 308, `${slug}: earlier bridge URL permanently redirects`)
    assert.equal(new URL(legacy.headers.get('location'), base).pathname, path)
    const trailingSlash = await get(`${path}/`)
    assert.equal(trailingSlash.status, 308, `${path}: slash variant redirects`)
    assert.equal(new URL(trailingSlash.headers.get('location'), base).pathname, path)
}

for (const [slug, network] of [
    ['usdc-to-solana', 'solana'],
    ['ton-to-usdc', 'ton'],
    ['usdc-to-sei', 'sei'],
    ['dai-to-solana', 'solana'],
    ['usdc-to-fuel', 'fuel'],
    ['dai-to-fuel', 'fuel'],
]) {
    const response = await get(`/transfer/${slug}`)
    assert.equal(response.status, 200, `/transfer/${slug}: serves the network guide without redirecting`)
    checkCanonical(await response.text(), `/transfer/${network}`)
}

for (const slug of ['dai', 'usdc', 'starknet_usdc', 'usdc-to-starknet']) {
    const response = await get(`/transfer/${slug}`)
    assert.equal(response.status, 308, `/transfer/${slug}: old guide permanently redirects`)
    assert.equal(new URL(response.headers.get('location'), base).pathname, '/transfer/starknet', `/transfer/${slug}: redirects to Starknet`)
}

for (const query of ['', '?theme=gitbook', '?theme=light']) {
    const path = `/integration${query}`
    const response = await get(path)
    assert.equal(response.status, 308, `${path}: legacy configurator redirects permanently`)
    assert.equal(response.headers.get('location'), `https://playground.layerswap.io/${query}`)
}

assert.equal((await get('/bridge/not-a-real-network')).status, 404, 'unknown networks return a real 404')
assert.equal((await get('/transfer/not-a-real-network')).status, 404, 'unknown guides return a real 404')
assert.equal((await get('/transfer/usdc-to-not-a-real-network')).status, 404, 'unknown USDC destinations return a real 404')
console.log(`SEO checks passed: ${urls.length} sitemap URLs, ${guideSlugs.length} server-rendered guides and FAQs, unique metadata, structured data, lastmod dates, social images, canonicals, internal links, redirects, robots, and 404 handling.`)
