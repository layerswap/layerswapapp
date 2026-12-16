// Axiom dashboards for landing, dashboard and explorer.
//   AXIOM_ADMIN_TOKEN=… node packages/telemetry/axiom/dashboards.mjs check [dataset]
//   AXIOM_ADMIN_TOKEN=… node packages/telemetry/axiom/dashboards.mjs publish [uid]
// `check` only runs the queries. `publish` creates or replaces whole dashboards, including any edits
// made in Axiom. Pass a uid, such as layerswap-explorer, to publish only that one.
// The bridge and widget streams (layerswap-frontend-*) are never read or changed here.
const API = 'https://api.axiom.co/v2'
const QUERY = 'https://us-east-1.aws.edge.axiom.co/v1/query/_apl?format=tabular'
const token = process.env.AXIOM_ADMIN_TOKEN

// A column exists only after its first value arrives, so reference each one safely.
const col = name => `ensure_field('${name}', typeof(string))`
const base = `extend type=${col('type')}, name=${col('name')}, session=${col('session_id')}, route=${col('route')}, step=${col('step')}, action=${col('action')}, operation=${col('operation')}, outcome=${col('outcome')}, reason=${col('reason_code')}, http_status=${col('http_status')}, ms=toreal(${col('duration_ms')}), payload=parse_json(${col('payload_json')}), meta=parse_json(${col('meta_json')})`
const operations = "where name == 'app_operation'"
const operationStats = "calls=count(), failed=countif(outcome == 'failed'), ['failed %']=round(100.0 * countif(outcome == 'failed') / count(), 1), ['p50 ms']=percentile(ms, 50), ['p95 ms']=percentile(ms, 95)"

// First observed outcome of each unique search per page load. Retries and "Load more" pages are left out,
// and so are records from before `first_outcome` existed.
const searches = `${operations} | where operation == 'swap_search' and tostring(payload.attributes.page) == '1' and tostring(payload.attributes.first_outcome) == 'true'`

const overview = [
    ['Sessions', 'Statistic', 'summarize dcount(session)'],
    ['Page views', 'Statistic', "where step == 'page_viewed' | summarize count()"],
    ['Active minutes', 'Statistic', `where step == 'engagement' | summarize round(sum(toreal(${col('active_ms')})) / 60000, 1)`],
    ['Errors', 'Statistic', "where type == 'exception' | summarize count()"],
    ['Failed requests %', 'Statistic', `${operations} | summarize round(100.0 * countif(outcome == 'failed') / count(), 1)`],
]
const health = [
    ['Page views over time', 'TimeSeries', "where step == 'page_viewed' | summarize ['page views']=count() by bin_auto(_time)"],
    ['Errors over time', 'TimeSeries', "where type == 'exception' | summarize errors=count() by bin_auto(_time)"],
    ['Requests by outcome', 'TimeSeries', `${operations} | summarize count() by bin_auto(_time), outcome`],
    ['Request p95 (ms)', 'TimeSeries', `${operations} | summarize p95=percentile(ms, 95) by bin_auto(_time)`],
    ['Requests', 'Table', `${operations} | summarize ${operationStats} by operation | order by calls desc`],
    ['Failed requests', 'Table', `${operations} | where outcome == 'failed' | summarize count=count(), sessions=dcount(session) by operation, http_status, reason | order by ['count'] desc`],
    ['Top errors', 'Table', "where type == 'exception' | summarize count=count(), sessions=dcount(session), ['last seen']=max(_time) by error=substring(tostring(payload.value), 0, 160), logged=substring(tostring(payload.context.console_message), 0, 100) | order by sessions desc | take 25"],
    ['Pages', 'Table', "where name == 'browser_experience' | summarize views=countif(step == 'page_viewed'), sessions=dcount(session) by route | order by views desc"],
    ['Web Vitals p75', 'Table', "where type == 'measurement' | extend v=payload['values'] | summarize samples=count(), LCP=percentile(toreal(v.lcp), 75), INP=percentile(toreal(v.inp), 75), CLS=percentile(toreal(v.cls), 75), FCP=percentile(toreal(v.fcp), 75), TTFB=percentile(toreal(v.ttfb), 75) by page=tostring(meta.view.name) | order by samples desc"],
    ['Releases and browsers', 'Table', "summarize sessions=dcount(session), errors=countif(type == 'exception'), ['last seen']=max(_time) by release=substring(tostring(meta.app.release), 0, 9), browser=tostring(meta.browser.name) | order by sessions desc | take 30"],
]
const count = step => `countif(step == '${step}')`

const dashboards = [
    {
        uid: 'layerswap-landing', name: 'Landing', dataset: 'layerswap-landing-prod', panels: [
            ['Clicks', 'Table', "where name == 'app_interaction' | summarize clicks=count(), sessions=dcount(session) by action, route | order by clicks desc"],
            ['Widget loading', 'Table', `${operations} | where operation == 'widget_load' | summarize ${operationStats} by kind=${col('kind')}`],
            ['Embedded widget funnel', 'Table', `where name == 'widget_flow' | summarize viewed=${count('form_viewed')}, started=${count('form_started')}, submitted=${count('form_submitted')}, created=${count('swap_created')}, sent=${count('transaction_submitted')}, completed=${count('swap_completed')} by route=tostring(meta.view.name)`],
            ['Embedded widget requests', 'Table', `where name == 'widget_operation' | summarize ${operationStats} by operation | order by calls desc`],
        ],
    },
    {
        uid: 'layerswap-dashboard', name: 'Partner dashboard', dataset: 'layerswap-dashboard-prod', panels: [
            ['Sign-in', 'Table', `where operation startswith 'sign_in' and name == 'app_operation' | summarize attempts=count(), succeeded=countif(outcome == 'succeeded'), failed=countif(outcome == 'failed'), sessions=dcount(session) by operation, method=${col('method')}`],
            ['Changes made', 'Table', `${operations} | where operation matches regex '^(POST|PUT|DELETE) ' | summarize succeeded=countif(outcome == 'succeeded'), failed=countif(outcome == 'failed'), organizations=dcount(${col('organization_id')}) by operation | order by succeeded desc`],
            ['Claims', 'Table', `${operations} | where operation startswith 'claim_' | summarize count=count(), sessions=dcount(session) by operation, outcome, reason`],
            ['Support chats', 'Table', `${operations} | where operation == 'support_chat' | summarize count=count() by outcome, http_status`],
        ],
    },
    {
        uid: 'layerswap-explorer', name: 'Explorer', dataset: 'layerswap-explorer-prod', panels: [
            ['First search outcome by input', 'Table', `${searches} | summarize searches=count(), ['no results %']=round(100.0 * countif(outcome == 'empty') / count(), 1), failed=countif(outcome == 'failed'), ['p95 ms']=percentile(ms, 95) by input=${col('query_type')}`],
            ['First search outcomes over time', 'TimeSeries', `${searches} | summarize count() by bin_auto(_time), outcome`],
            ['Analytics by period', 'Table', `${operations} | where operation == 'analytics' | summarize ${operationStats} by period=${col('period')}`],
            ['Submitted searches', 'Statistic', "where action == 'search_submitted' | summarize count()"],
        ],
    },
]

async function request(url, method, body) {
    const response = await fetch(url, {
        method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body && JSON.stringify(body),
    })
    const data = await response.json().catch(() => undefined)
    return { ok: response.ok, status: response.status, data }
}

const apl = (dataset, query) => `['${dataset}'] | ${base} | ${query}`
const allPanels = dashboard => [...overview, ...dashboard.panels, ...health]

function build({ uid, name, dataset }, panels) {
    const charts = panels.map(([title, type, query], index) => ({
        id: `${uid}-${index}`, name: title, type, datasetId: dataset, query: { apl: apl(dataset, query), queryOptions: {} },
    }))
    let x = 0, y = 0
    const layout = panels.map(([, type], index) => {
        // Five overview numbers share the first row; everything else is two per row.
        const first = index < overview.length
        const w = first ? (index < 2 ? 3 : 2) : 6
        const h = first ? 3 : type === 'Table' ? 7 : 5
        if (index === overview.length) { x = 0; y = 3 }
        const item = { i: `${uid}-${index}`, x, y, w, h, minW: 2, minH: 2, moved: false, static: false }
        x += w
        if (!first && x >= 12) { x = 0; y += 7 }
        return item
    })
    return {
        name, description: `Browser telemetry from ${dataset}. Defined in packages/telemetry/axiom/dashboards.mjs.`,
        owner: 'X-AXIOM-EVERYONE', datasets: [dataset], charts, layout,
        refreshTime: 300, schemaVersion: 2, timeWindowStart: 'qr-now-7d', timeWindowEnd: 'qr-now',
    }
}

const [command, override] = process.argv.slice(2)
if (!token || !['check', 'publish'].includes(command)) {
    console.error('Set AXIOM_ADMIN_TOKEN and pass check or publish.')
    process.exit(1)
}
const selected = command === 'publish' && override ? dashboards.filter(({ uid }) => uid === override) : dashboards
if (!selected.length) {
    console.error(`Unknown dashboard ${override}`)
    process.exit(1)
}
for (const dashboard of selected) {
    const panels = allPanels(dashboard)
    if (command === 'check') {
        for (const [title, , query] of panels) {
            const { ok, status, data } = await request(QUERY, 'POST', { apl: apl(override ?? dashboard.dataset, query), startTime: 'now-7d', endTime: 'now' })
            const rows = data?.tables?.[0]?.columns?.[0]?.length ?? 0
            console.log(ok ? 'ok  ' : 'FAIL', dashboard.name, '|', title, '|', ok ? `${rows} rows` : `${status} ${data?.message}`)
            if (!ok) process.exitCode = 1
        }
        continue
    }
    const body = { dashboard: build(dashboard, panels), overwrite: true }
    const existing = await request(`${API}/dashboards/uid/${dashboard.uid}`, 'GET')
    const { ok, status, data } = existing.ok
        ? await request(`${API}/dashboards/uid/${dashboard.uid}`, 'PUT', body)
        : await request(`${API}/dashboards`, 'POST', { ...body, uid: dashboard.uid })
    console.log(ok ? (existing.ok ? 'updated' : 'created') : 'FAIL', dashboard.name, ok ? '' : `${status} ${JSON.stringify(data)}`)
    if (!ok) process.exitCode = 1
}
