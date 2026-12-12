// Phase 0 proofs 0.3 (routing with the launch link) and 0.4 (/api/v1 from the
// browser), driven through the spike client that the page exposes as
// window.__spike. Needs a running console (see serve.sh).
//
//   BIN=<supabricks binary> PROJECT=<project dir> SUPABRICKS_DATA_DIR=<data dir> \
//   GOVERNED=http://127.0.0.1:<port> node api-probe.mjs <outDir>
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [, , outDir] = process.argv
const { BIN, PROJECT, GOVERNED } = process.env
mkdirSync(outDir, { recursive: true })
const launch = () => JSON.parse(execFileSync(BIN, ['console', '--no-open', '--project', PROJECT], { env: process.env, encoding: 'utf8' })).url

const checks = []
const check = (step, name, pass, evidence) => { checks.push({ step, name, pass: !!pass, evidence }); console.log(`${pass ? 'PASS' : 'FAIL'} ${step} ${name}${evidence === undefined ? '' : ' :: ' + JSON.stringify(evidence).slice(0, 260)}`) }
const redact = (s) => String(s).replace(/[0-9a-f]{64}/g, '<token>')

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const violations = [], seenUrls = []
const newContext = async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await context.exposeFunction('__cspReport', (v) => violations.push(v))
  await context.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => window.__cspReport({ directive: e.effectiveDirective, blocked: e.blockedURI })))
  context.on('request', (r) => seenUrls.push(r.url()))
  return context
}
const ready = (page) => page.waitForFunction(() => !!window.__spike && !!document.querySelector('#root')?.firstChild, null, { timeout: 15000 })
const state = (page) => page.evaluate(() => ({ href: location.href, hash: location.hash, session: window.__spike.session, length: history.length, h1: document.querySelector('h1')?.textContent ?? null }))
// ---------------------------------------------------------------- 0.3 routing
const context = await newContext()
const page = await context.newPage()
const first = launch()
const token = /#launch=([0-9a-f]{64})/.exec(first)[1]
const origin = new URL(first).origin
await page.goto(first, { waitUntil: 'load' }); await ready(page)
let s = await state(page)
check('0.3', 'launch link opens a session', s.session.profile === 'local' && s.session.authenticated, { profile: s.session.profile, authenticated: s.session.authenticated })
check('0.3', 'token is gone from the address bar', !s.href.includes('launch') && !s.href.includes(token), { href: redact(s.href) })
check('0.3', 'router starts on its default route after the token is removed', s.hash.startsWith('#/'), { hash: s.hash })

await page.goto(`${origin}/#/databases/app/backups`); await page.waitForTimeout(300)
await page.goto(`${origin}/#/sync`); await page.waitForTimeout(300)
await page.goBack(); await page.waitForTimeout(300)
const back1 = (await state(page)).hash
await page.goBack(); await page.waitForTimeout(300)
const back2 = await state(page)
await page.goForward(); await page.waitForTimeout(300)
const forward = (await state(page)).hash
check('0.3', 'back and forward move between hash routes', back1 === '#/databases/app/backups' && forward === '#/databases/app/backups', { back1, back2: back2.hash, forward })
check('0.3', 'no history entry holds the token', !back2.href.includes(token), { earliest: redact(back2.href) })

await page.goto(`${origin}/#/databases/app/backups`); await page.reload({ waitUntil: 'load' }); await ready(page); await page.waitForSelector('h1', { timeout: 10000 }).catch(() => {})
s = await state(page)
check('0.3', 'reload on a deep route keeps the route and the session', s.hash === '#/databases/app/backups' && s.session.authenticated && !!s.h1, { hash: s.hash, authenticated: s.session.authenticated, h1: s.h1 })

const replay = await (await newContext()).newPage()
await replay.goto(first, { waitUntil: 'load' }); await ready(replay)
s = await state(replay)
check('0.3', 'a used launch link is refused and the page still starts', s.session.authenticated === false && s.session.status === 401 && !s.href.includes(token), { status: s.session.status, href: redact(s.href) })
await replay.context().close()

// A launch link opened in the tab that already shows the console: only the fragment changes, nothing reloads.
await page.goto(`${origin}/#/sync`); await page.waitForTimeout(300)
const again = launch(), againToken = /#launch=([0-9a-f]{64})/.exec(again)[1]
await page.evaluate((url) => { location.href = url }, again); await page.waitForTimeout(1200)
s = await state(page)
const renewed = await page.evaluate(() => window.__spike.renewed)
await page.goBack(); await page.waitForTimeout(300)
const behind = await state(page)
check('0.3', 'a launch link opened in an open console tab is consumed without a reload', renewed.length === 1 && renewed[0].authenticated && s.hash === '#/sync' && !s.href.includes(againToken) && !behind.href.includes(againToken), { renewed: renewed.map((r) => r.authenticated), hash: s.hash, behind: behind.hash })
check('0.3', 'no token appears in a request URL', !seenUrls.some((u) => u.includes(token) || u.includes(againToken) || u.includes('launch=')), { requests: seenUrls.length })

if (GOVERNED) {
  const g = await (await newContext()).newPage()
  await g.goto(`${GOVERNED}/auth/v1/console#/sync`, { waitUntil: 'load' }); await ready(g)
  await g.reload({ waitUntil: 'load' }); await ready(g)
  s = await state(g)
  check('0.3', 'governed: deep route survives reload; context read; signed out', s.session.profile === 'governed' && s.session.authenticated === false && s.hash === '#/sync', { profile: s.session.profile, authenticated: s.session.authenticated, hash: s.hash })
  const denied = await g.evaluate(async () => { try { await window.__spike.control({ action: 'projects' }); return null } catch (e) { return { status: e.status, code: e.code, message: e.message } } })
  check('0.4', 'governed: a control command without a session is a 401 problem', denied?.status === 401, denied)
  await g.context().close()
}

// ---------------------------------------------------------------- 0.4 /api/v1
const api = (fn, arg) => page.evaluate(fn, arg)

const version = await api(() => window.__spike.v1('GET', '/server/version'))
check('0.4', 'GET /server/version', version.status === 200 && version.data.api_version === 'v1' && version.data.profile === 'local', version.data)

const projects = await api(() => window.__spike.v1('GET', '/projects'))
const sessionProject = (await state(page)).session.projectId
const mine = projects.data.items.find((p) => p.source_id === 'src_' + sessionProject.replaceAll('-', ''))
check('0.4', 'the session project is found in GET /projects by source_id', !!mine, { session_project_id: sessionProject, api_project_id: mine?.id, source_id: mine?.source_id })
const P = mine.id

const stamp = Date.now().toString(36)
const created = await api(async ({ P, name }) => {
  const s = window.__spike, key = crypto.randomUUID(), polls = []
  const first = await s.v1('POST', `/projects/${P}/databases`, { body: { name }, key })
  const done = await s.wait(P, first.data, (o, retryAfter) => polls.push([o.state, retryAfter]))
  const again = await s.v1('POST', `/projects/${P}/databases`, { body: { name }, key })
  let reused = null
  try { await s.v1('POST', `/projects/${P}/databases`, { body: { name: name + '-x' }, key }) } catch (e) { reused = { status: e.status, code: e.code } }
  return { status: first.status, operation: first.data, done, polls, againStatus: again.status, againId: again.data.id, reused, key }
}, { P, name: `alpha-${stamp}` })
check('0.4', 'create with Idempotency-Key answers 202 with an Operation', created.status === 202 && created.operation.kind === 'database.create' && created.operation.idempotency_key === created.key, { status: created.status, kind: created.operation.kind, state: created.operation.state })
check('0.4', 'the operation is polled to a final state, honouring Retry-After', created.done.state === 'succeeded', { final: created.done.state, polls: created.polls.length, retryAfter: created.polls[0]?.[1] ?? null })
check('0.4', 'the same key and request returns the same operation', created.againId === created.operation.id, { status: created.againStatus })
check('0.4', 'the same key with a different request is refused', created.reused?.status === 409 && created.reused?.code === 'idempotency_key_reused', created.reused)

// Lost reply: the request reaches the server, the page never sees the answer.
const lost = await api(async ({ P, name }) => {
  const s = window.__spike, real = window.fetch
  let dropped = 0
  window.fetch = async (input, init) => {
    if (init?.method === 'POST' && String(input).endsWith('/databases') && !dropped) { dropped++; await real(input, init); throw new TypeError('Failed to fetch') }
    return real(input, init)
  }
  try {
    const key = crypto.randomUUID()
    const operation = await s.start(P, (k) => s.v1('POST', `/projects/${P}/databases`, { body: { name }, key: k }), key)
    const done = await s.wait(P, operation)
    const all = (await s.v1('GET', `/projects/${P}/databases`)).data.items.filter((d) => d.name === name)
    return { dropped, recovered: operation.recovered, state: done.state, target: done.target, copies: all.length }
  } finally { window.fetch = real }
}, { P, name: `beta-${stamp}` })
check('0.4', 'a lost reply is recovered by key without sending the change twice', lost.dropped === 1 && lost.recovered === 'found' && lost.state === 'succeeded' && lost.copies === 1, { dropped: lost.dropped, recovered: lost.recovered, state: lost.state, copies: lost.copies })
const D = lost.target.id

const fenced = await api(async ({ P, D, name }) => {
  const s = window.__spike, out = {}
  const problem = async (fn) => { try { const r = await fn(); return { status: r.status } } catch (e) { return { status: e.status, code: e.code } } }
  const read = await s.v1('GET', `/projects/${P}/databases/${D}`)
  out.etag = read.etag
  const renamed = await s.v1('PATCH', `/projects/${P}/databases/${D}`, { body: { name }, ifMatch: read.etag })
  out.renamed = { status: renamed.status, name: renamed.data.name, etag: renamed.etag }
  out.stale = await problem(() => s.v1('PATCH', `/projects/${P}/databases/${D}`, { body: { name: name + '-2' }, ifMatch: read.etag }))
  const confirm = encodeURIComponent(name)
  out.deleteWithoutIfMatch = await problem(() => s.v1('DELETE', `/projects/${P}/databases/${D}?confirm=${confirm}`, { key: crypto.randomUUID() }))
  out.deleteWithoutKey = await problem(() => s.v1('DELETE', `/projects/${P}/databases/${D}?confirm=${confirm}`, { ifMatch: renamed.etag }))
  try {
    const removal = await s.start(P, (k) => s.v1('DELETE', `/projects/${P}/databases/${D}?confirm=${confirm}`, { key: k, ifMatch: renamed.etag }))
    const done = await s.wait(P, removal)
    out.deleted = { state: done.state, after: await problem(() => s.v1('GET', `/projects/${P}/databases/${D}`)) }
  } catch (e) { out.deleted = { status: e.status, code: e.code, detail: e.detail } }
  return out
}, { P, D, name: `gamma-${stamp}` })
check('0.4', 'a read returns an ETag', !!fenced.etag, { etag: fenced.etag })
check('0.4', 'a rename with If-Match succeeds and returns the new ETag', fenced.renamed.status === 200 && fenced.renamed.etag !== fenced.etag, fenced.renamed)
check('0.4', 'a stale If-Match is refused with 412', fenced.stale.status === 412, fenced.stale)
check('0.4', 'a delete without If-Match is refused with 428', fenced.deleteWithoutIfMatch.status === 428, fenced.deleteWithoutIfMatch)
check('0.4', 'a delete without Idempotency-Key is refused', fenced.deleteWithoutKey.status === 400, fenced.deleteWithoutKey)
check('0.4', 'delete runs as an operation and the database is gone', fenced.deleted?.state === 'succeeded' && fenced.deleted?.after?.status === 404, fenced.deleted)

const misc = await api(async ({ P }) => {
  const s = window.__spike, out = {}
  const raw = async (method, path, headers = {}, body) => { const r = await fetch(path, { method, headers, body, credentials: 'same-origin' }); return { status: r.status, type: r.headers.get('Content-Type'), body: (await r.text()).slice(0, 200) } }
  out.missing = await raw('GET', '/api/v1/projects/prj_00000000000000000000000000000000')
  out.noCsrf = await raw('POST', `/api/v1/projects/${P}/databases`, { 'Content-Type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, JSON.stringify({ name: 'never' }))
  out.unknownField = await raw('PATCH', `/api/v1/projects/${P}`, { 'Content-Type': 'application/json', 'X-CSRF-Token': 'x' }, '{}')
  out.queryOutsideV1 = await raw('GET', '/api/overview?x=1', { 'X-Supabricks-Console': '1' })
  out.overview = await raw('GET', '/api/overview', { 'X-Supabricks-Console': '1' })
  const page1 = await s.v1('GET', `/projects/${P}/operations?limit=1`)
  const page2 = page1.data.next_cursor ? await s.v1('GET', `/projects/${P}/operations?limit=1&cursor=${encodeURIComponent(page1.data.next_cursor)}`) : null
  out.paging = { first: page1.data.items.length, cursor: !!page1.data.next_cursor, second: page2?.data.items.length ?? null, different: page2 ? page2.data.items[0]?.id !== page1.data.items[0]?.id : null }
  const dbs = (await s.v1('GET', `/projects/${P}/databases`)).data.items
  out.databases = dbs.map((d) => ({ name: d.name, state: d.state, branch_count: d.branch_count, connections: d.connections }))
  const c = await s.v1('GET', `/projects/${P}/databases/${dbs[0].id}/connection`)
  out.connection = Object.keys(c.data)
  return out
}, { P })
check('0.4', 'errors are application/problem+json with a stable code', misc.missing.status === 404 && /problem\+json/.test(misc.missing.type) && /"code":"not_found"/.test(misc.missing.body), { status: misc.missing.status, type: misc.missing.type })
check('0.4', 'a change without X-CSRF-Token is refused', misc.noCsrf.status === 403, { status: misc.noCsrf.status, body: misc.noCsrf.body })
check('0.4', 'query strings are refused outside /api/v1 and accepted inside', misc.queryOutsideV1.status === 403 && misc.overview.status === 200, { outside: misc.queryOutsideV1.status, plain: misc.overview.status })
check('0.4', 'lists page with limit and cursor', misc.paging.first === 1 && misc.paging.cursor && misc.paging.second === 1 && misc.paging.different, misc.paging)
check('0.4', 'database list and connection details are served', misc.databases.length >= 1 && misc.connection.length > 0, { databases: misc.databases, connection_fields: misc.connection })

// Can this project's console work on another project?
const other = await api(async ({ name }) => {
  const s = window.__spike, out = {}
  const problem = async (fn) => { try { const r = await fn(); return { status: r.status, data: r.data } } catch (e) { return { status: e.status, code: e.code, detail: e.detail } } }
  const made = await problem(() => s.v1('POST', '/projects', { body: { name }, key: crypto.randomUUID() }))
  out.create = { status: made.status, code: made.code, detail: made.detail, state: made.data?.state, kind: made.data?.kind }
  let id = made.data?.target?.id ?? made.data?.id
  if (made.data?.kind) { const done = await s.wait(made.data.project_id ?? id, made.data).catch((e) => ({ state: 'wait-failed', message: e.message })); out.create.final = done.state; id = done.target?.id ?? id }
  out.id = id
  if (id) {
    out.read = await problem(() => s.v1('GET', `/projects/${id}`)); out.read = { status: out.read.status, code: out.read.code }
    const list = await problem(() => s.v1('GET', `/projects/${id}/databases`)); out.list = { status: list.status, code: list.code, count: list.data?.items?.length }
    const db = await problem(() => s.v1('POST', `/projects/${id}/databases`, { body: { name: 'main' }, key: crypto.randomUUID() }))
    out.createDatabase = { status: db.status, code: db.code, detail: db.detail, kind: db.data?.kind }
  }
  out.projects = (await s.v1('GET', '/projects')).data.items.map((p) => p.name)
  return out
}, { name: `other-${stamp}` })
check('0.4', 'another project can be created and read from this console', [200, 201, 202].includes(other.create.status) && other.read?.status === 200, other)

check('all', 'no content security violation during the run', violations.length === 0, { violations: violations.length })
await browser.close()
writeFileSync(join(outDir, 'api-report.json'), JSON.stringify({ checks, other, misc: { ...misc, connection: misc.connection } }, null, 1))
const failed = checks.filter((c) => !c.pass)
console.log(`\n${checks.length - failed.length} of ${checks.length} checks passed`)
process.exit(failed.length ? 1 : 0)
