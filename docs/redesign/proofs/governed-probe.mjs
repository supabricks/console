// Phase 0 proof 0.9: governed sign-in through a real identity provider, and
// /api/v1 relayed through the control endpoint, driven through the spike
// client that the page exposes as window.__spike. Needs a governed console
// with a provider (serve.sh start, then idp.py start).
//
//   GOVERNED=http://127.0.0.1:<port> FIXTURE=<work>/idp/fixture.json \
//   [DEV=http://127.0.0.1:<dev port>] node governed-probe.mjs <outDir>
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [, , outDir] = process.argv
const { GOVERNED, FIXTURE, DEV } = process.env
const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8'))
const provider = new URL(fixture.issuer).origin
const consoleUrl = GOVERNED + '/auth/v1/console'
mkdirSync(outDir, { recursive: true })

const checks = []
const check = (name, pass, evidence) => { checks.push({ name, pass: !!pass, evidence }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${evidence === undefined ? '' : ' :: ' + JSON.stringify(evidence).slice(0, 300)}`) }
const notes = {}

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const violations = [], errors = []
const person = async () => {
  // The provider uses the platform's test certificate, which no browser trusts.
  const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } })
  await context.exposeFunction('__cspReport', (v) => violations.push(v))
  await context.addInitScript(() => { if (location.protocol === 'http:') document.addEventListener('securitypolicyviolation', (e) => window.__cspReport({ directive: e.effectiveDirective, blocked: e.blockedURI, page: location.pathname })) })
  context.on('page', (page) => page.on('pageerror', (e) => errors.push(String(e).slice(0, 200))))
  context.on('request', (r) => unanswered.set(r, Date.now()))
  context.on('requestfinished', (r) => unanswered.delete(r))
  context.on('requestfailed', (r) => unanswered.delete(r))
  return context
}
// When a page does not come up, say which requests were still unanswered.
const unanswered = new Map()
const ready = (page) => page.waitForFunction(() => !!window.__spike && !!document.querySelector('#root')?.firstChild, null, { timeout: 20000 }).catch(async (error) => {
  const now = Date.now()
  console.log('NOT READY', page.url(), JSON.stringify([...unanswered].map(([r, at]) => `${r.method()} ${new URL(r.url()).pathname} open ${now - at} ms`)))
  console.log(JSON.stringify(await page.evaluate(() => ({ spike: typeof window.__spike, root: document.querySelector('#root')?.childElementCount, body: document.body.innerText.slice(0, 200) })).catch((e) => String(e))))
  throw error
})
const state = (page) => page.evaluate(() => ({ href: location.href, hash: location.hash, session: window.__spike.session, stored: Object.keys(sessionStorage), visibleCookies: document.cookie }))
const cookies = async (context) => (await context.cookies(GOVERNED + '/auth/v1/context')).filter((c) => c.name.startsWith('sb_'))
  .map((c) => ({ name: c.name.replace(/_[0-9a-f]{16}$/, ''), path: c.path, httpOnly: c.httpOnly, sameSite: c.sameSite, secure: c.secure, domain: c.domain }))
// Run fn in the page with a helper that turns a thrown problem into a value.
const inPage = (page, fn, arg) => page.evaluate(`(async (arg) => {
  const s = window.__spike
  const attempt = async (run) => { try { const r = await run(); return r } catch (e) { return { threw: true, status: e.status, code: e.code, title: e.message, detail: e.detail, problem: e instanceof s.ApiProblem } } }
  return (${fn.toString()})(s, attempt, arg)
})(${JSON.stringify(arg ?? null)})`)
async function signIn(page, name, { expectPrompt = true } = {}) {
  await page.getByRole('button', { name: /single sign-on/ }).click()
  if (expectPrompt) {
    await page.locator('#username').fill(name, { timeout: 20000 })
    await page.locator('#password').fill(fixture.password)
    await page.locator('#kc-login').click()
  }
  await page.waitForURL((url) => url.origin === GOVERNED && url.pathname === '/auth/v1/console', { timeout: 20000 })
  await ready(page)
}

// ------------------------------------------------------------- signed out
const alice = await person()
const page = await alice.newPage()
const trail = []
page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) { const url = new URL(frame.url()); trail.push(url.origin + url.pathname + (url.search ? '?…' : '') + url.hash) } })
await page.goto(consoleUrl + '#/databases', { waitUntil: 'load' }); await ready(page)
await page.getByRole('heading', { name: 'Sign in' }).waitFor()
let s = await state(page)
check('signed out, any route shows Sign in and the route is kept for the return', s.hash === '#/signin' && s.session.authenticated === false && s.stored.join() === 'console.return', { hash: s.hash, stored: s.stored })
const signedOutCall = await inPage(page, (s, attempt) => attempt(() => s.v1('GET', '/projects')))
check('signed out, a relayed call is refused with 401', signedOutCall.threw && signedOutCall.status === 401 && signedOutCall.code === 'unauthorized', signedOutCall)
const pending = await cookies(alice)
check('the pending sign-in cookie is HttpOnly, SameSite=Lax and limited to /auth/v1', pending.length === 1 && pending[0].name === 'sb_login' && pending[0].httpOnly && pending[0].sameSite === 'Lax' && pending[0].path === '/auth/v1', pending)

// ------------------------------------------------------------- sign in
await page.getByRole('button', { name: /single sign-on/ }).click()
await page.locator('#username').waitFor({ timeout: 20000 })
check('the form post leaves for the provider under the content security policy', new URL(page.url()).origin === provider && violations.length === 0, { at: new URL(page.url()).origin + new URL(page.url()).pathname, violations: violations.length })
await page.locator('#username').fill('alice')
await page.locator('#password').fill(fixture.password)
await page.locator('#kc-login').click()
await page.waitForURL((url) => url.origin === GOVERNED && url.pathname === '/auth/v1/console', { timeout: 20000 }); await ready(page)
s = await state(page)
check('after the provider, the console is signed in on the route the person asked for', s.session.authenticated === true && s.hash === '#/databases' && s.session.returnedTo === '#/databases' && !new URL(s.href).search, { hash: s.hash, transport: s.session.transport })
check('nothing from sign-in is left where the page can read it', s.stored.length === 0 && s.visibleCookies === '' && !JSON.stringify(s.session).includes(fixture.password), { sessionStorage: s.stored, documentCookie: s.visibleCookies })
const held = await cookies(alice)
check('session cookies are HttpOnly, SameSite=Lax and limited to /auth/v1', held.length === 2 && held.every((c) => c.httpOnly && c.sameSite === 'Lax' && c.path === '/auth/v1') && held.map((c) => c.name).sort().join() === 'sb_csrf,sb_identity', held)
notes.trail = trail.slice()
check('the address with the one-time code is not the page the person ends on, and is not in the tab history as a page', !trail.at(-1).includes('?') && trail.filter((t) => t.startsWith(GOVERNED + '/auth/v1/callback')).length === 0, trail)
await page.reload({ waitUntil: 'load' }); await ready(page)
s = await state(page)
check('a reload keeps the session and the route', s.session.authenticated && s.hash === '#/databases', { hash: s.hash })
const second = await alice.newPage()
await second.goto(consoleUrl + '#/home', { waitUntil: 'load' }); await ready(second)
check('a second tab is signed in without asking', (await state(second)).session.authenticated === true)
const who = await inPage(page, async (s, attempt) => ({ context: await attempt(() => s.control({ action: 'workspace', command: { action: 'context' } })), directory: await attempt(() => s.control({ action: 'workspace', command: { action: 'directory' } })), now: Date.now() }))
notes.context = { label: who.context.label, realm_administrator: who.context.realm_administrator, scopes: who.context.identity?.scopes, expires_in_s: Math.round((who.context.identity?.expires_ms - who.now) / 1000) }
check('typed control commands answer: who am I, and the directory', who.context.label === 'alice@example.test' && who.context.realm_administrator === true && Array.isArray(who.directory.principals), notes.context)

// ------------------------------------------------------------- relay
const stamp = Date.now().toString(36)
let dropped = 0
await page.route('**/auth/v1/control', async (route) => {
  const sent = route.request().postDataJSON()
  if (dropped === 0 && sent?.action === 'api' && sent.call.method === 'POST' && sent.call.path === '/projects') {
    dropped++
    await route.fetch() // the server does the work
    return route.abort('connectionreset') // the reply never arrives
  }
  return route.fallback()
})
const relay = await inPage(page, async (s, attempt, { name }) => {
  const out = {}
  out.version = await attempt(() => s.v1('GET', '/server/version'))
  const key = crypto.randomUUID()
  const send = () => s.v1('POST', '/projects', { body: { name }, key })
  out.first = await attempt(send) // its reply is dropped by the probe
  out.again = await attempt(send) // same key
  const operation = out.again.data
  const project = operation.project_id
  const polls = []
  out.final = await attempt(() => s.wait(project, operation, (o, retryAfter) => polls.push([o.state, retryAfter])))
  out.polls = polls.length
  out.third = await attempt(send) // same key after it finished
  const list = await attempt(() => s.v1('GET', '/projects'))
  out.named = list.data.items.filter((p) => p.name === name).length
  out.role = list.data.items.find((p) => p.id === project)?.my_role
  out.byKey = await attempt(() => s.v1('GET', `/projects/${project}/operations?idempotency_key=${encodeURIComponent(key)}`))
  out.limit = await attempt(() => s.v1('GET', `/projects/${project}/operations?limit=1`))
  const read = await attempt(() => s.v1('GET', `/projects/${project}`))
  out.read = { status: read.status, etag: read.etag, revision: read.data?.revision }
  const patched = await attempt(() => s.v1('PATCH', `/projects/${project}`, { body: { description: 'through the relay' }, ifMatch: read.etag }))
  out.patched = { status: patched.status, etag: patched.etag, description: patched.data?.description }
  out.stale = await attempt(() => s.v1('PATCH', `/projects/${project}`, { body: { description: 'stale' }, ifMatch: read.etag }))
  const unconditional = await attempt(() => s.v1('PATCH', `/projects/${project}`, { body: { description: 'no If-Match' } }))
  out.noMatch = { status: unconditional.status, code: unconditional.code }
  const databases = await attempt(() => s.v1('GET', `/projects/${project}/databases`))
  out.databases = databases.data?.items?.map((d) => ({ name: d.name, state: d.state }))
  const database = databases.data?.items?.[0]?.id
  const branches = await attempt(() => s.v1('GET', `/projects/${project}/databases/${database}/branches`))
  out.branches = branches.data?.items?.length
  const connection = await attempt(() => s.v1('GET', `/projects/${project}/databases/${database}/connection`))
  out.connection = { status: connection.status, code: connection.code, fields: connection.data ? Object.keys(connection.data) : undefined }
  out.refused = await attempt(() => s.v1('POST', `/projects/${project}/databases`, { body: { name: 'second' }, key: crypto.randomUUID() }))
  out.unknown = await attempt(() => s.v1('GET', '/nothing'))
  out.method = await attempt(() => s.v1('DELETE', '/server/version'))
  out.direct = await fetch('/api/v1/server/version').then(async (r) => ({ status: r.status, challenge: r.headers.get('WWW-Authenticate'), code: (await r.json()).code }))
  out.wrongToken = await fetch('/auth/v1/control', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'f'.repeat(64) }, body: JSON.stringify({ action: 'projects' }) }).then(async (r) => ({ status: r.status, body: await r.json() }))
  out.afterWrongToken = (await attempt(() => s.control({ action: 'projects' }))).projects?.length
  out.project = project
  out.deployment = (await s.control({ action: 'projects' })).projects.find((p) => p.name === name)?.deployment_id
  return out
}, { name: `relay-${stamp}` })
await page.unroute('**/auth/v1/control')
check('the relay answers as the direct route would: status, body and profile', relay.version.status === 200 && relay.version.data.profile === 'governed', relay.version.data)
check('a write through the relay starts an operation (202, Retry-After)', relay.again.status === 202 && relay.again.retryAfter >= 1 && relay.again.data.kind, { status: relay.again.status, retryAfter: relay.again.retryAfter, kind: relay.again.data?.kind })
check('a lost reply is recovered by sending the same key: one operation, one project', dropped === 1 && relay.first.threw && !relay.first.problem && relay.third.data?.id === relay.again.data.id && relay.named === 1, { dropped, lost: relay.first.title, sameOperation: relay.third.data?.id === relay.again.data.id, projects: relay.named })
check('the operation is polled to its end through the relay', ['succeeded', 'failed'].includes(relay.final.state), { state: relay.final.state, polls: relay.polls, error: relay.final.error })
notes.createProject = { final: relay.final.state, error: relay.final.error, databases: relay.databases }
check('the creator is the project administrator', relay.role === 'administrator', { role: relay.role })
check('query parameters pass through the relay', relay.byKey.data?.items?.length === 1 && relay.limit.data?.items?.length === 1, { byKey: relay.byKey.data?.items?.length, limit: relay.limit.data?.items?.length, next: !!relay.limit.data?.next_cursor })
check('ETag and If-Match pass through the relay', !!relay.read.etag && relay.patched.status === 200 && relay.patched.etag !== relay.read.etag && relay.stale.threw && relay.stale.status === 412 && relay.stale.code === 'revision_mismatch', { read: relay.read, patched: relay.patched, stale: { status: relay.stale.status, code: relay.stale.code }, withoutIfMatch: relay.noMatch })
check('reads of databases, branches and connection details are served', relay.databases?.length >= 1 && relay.branches >= 1 && relay.connection.status === 200, { databases: relay.databases, branches: relay.branches, connection: relay.connection })
check('an operation the governed profile does not offer is a problem with its own code', relay.refused.threw && relay.refused.status === 403 && relay.refused.code === 'unavailable_in_profile', relay.refused)
check('unknown paths and methods are problems, as on the direct route', relay.unknown.status === 404 && relay.unknown.code === 'not_found' && relay.method.status === 405, { unknown: relay.unknown.code, method: relay.method.code })
check('the direct route does not take the browser session', relay.direct.status === 401 && relay.direct.challenge === 'Bearer', relay.direct)
check('a wrong CSRF token is 403 and the session stays open', relay.wrongToken.status === 403 && relay.afterWrongToken >= 1, relay.wrongToken)

// ------------------------------------------------------------- a second person
const bob = await person()
const bobPage = await bob.newPage()
await bobPage.goto(consoleUrl, { waitUntil: 'load' }); await ready(bobPage)
await signIn(bobPage, 'bob')
const before = await inPage(bobPage, async (s, attempt, { project, deployment }) => ({
  id: s.session.person.actor_id,
  context: await attempt(() => s.control({ action: 'workspace', command: { action: 'context' } })),
  listed: (await attempt(() => s.v1('GET', '/projects'))).data?.items?.some((p) => p.id === project),
  read: await attempt(() => s.v1('GET', `/projects/${project}`)),
  change: await attempt(() => s.v1('PATCH', `/projects/${project}`, { body: { description: 'bob' }, ifMatch: '"1"' })),
  viaControl: (await attempt(() => s.control({ action: 'projects' }))).projects?.some((p) => p.deployment_id === deployment),
}), { project: relay.project, deployment: relay.deployment })
check('a second person signs in separately and is not an administrator', before.context.label === 'bob@example.test' && before.context.realm_administrator === false && before.id !== (await state(page)).session.person.actor_id, { label: before.context.label, admin: before.context.realm_administrator })
check('without a role, a project does not exist for that person', before.listed === false && before.viaControl === false && before.read.status === 404 && before.read.code === 'not_found' && before.change.status === 404, { listed: before.listed, read: { status: before.read.status, code: before.read.code, detail: before.read.detail }, change: before.change.status })
const granted = await inPage(page, async (s, attempt, { deployment, bob }) => {
  const policy = await s.control({ action: 'policy', deployment })
  return attempt(() => s.control({ action: 'set_role', deployment, subject: { kind: 'principal', id: bob }, role: 'viewer', expected_policy: policy.policy_revision, key: crypto.randomUUID() }))
}, { deployment: relay.deployment, bob: before.id })
const after = await inPage(bobPage, async (s, attempt, { project }) => {
  const read = await attempt(() => s.v1('GET', `/projects/${project}`))
  return { read: { status: read.status, role: read.data?.my_role }, change: await attempt(() => s.v1('PATCH', `/projects/${project}`, { body: { description: 'bob' }, ifMatch: read.etag })) }
}, { project: relay.project })
check('after the administrator grants viewer, the person can read and is refused a change with 403', !granted.threw && after.read.status === 200 && after.read.role === 'viewer' && after.change.status === 403 && after.change.code === 'not_permitted', { grant: granted.threw ? granted : 'ok', read: after.read, change: { status: after.change.status, code: after.change.code, detail: after.change.detail } })

// ------------------------------------------------------------- development server
if (DEV) {
  const dev = await alice.newPage()
  await dev.goto(DEV + '/#/databases', { waitUntil: 'load' }); await ready(dev)
  const viaDev = await inPage(dev, async (s, attempt) => ({ session: s.session.authenticated, profile: s.session.profile, version: await attempt(() => s.v1('GET', '/server/version')), projects: (await attempt(() => s.v1('GET', '/projects'))).data?.items?.length }))
  check('the development page uses the session opened on the binary, and its relay calls pass', viaDev.session === true && viaDev.profile === 'governed' && viaDev.version.status === 200 && viaDev.projects >= 1, { authenticated: viaDev.session, version: viaDev.version.status, projects: viaDev.projects })
  await dev.close()
}

// ------------------------------------------------------------- sign out
await inPage(page, (s) => { s.signOut() })
await page.waitForURL(GOVERNED + '/auth/v1/', { timeout: 20000 }); await ready(page)
await page.getByRole('heading', { name: 'Sign in' }).waitFor()
s = await state(page)
check('sign-out lands on Sign in and removes the session cookies', s.session.authenticated === false && s.hash === '#/signin' && (await cookies(alice)).every((c) => c.name === 'sb_login'), { href: s.href.replace(GOVERNED, ''), cookies: (await cookies(alice)).map((c) => c.name) })
const lost = await inPage(second, async (s, attempt) => ({ relay: await attempt(() => s.v1('GET', '/projects')), control: await attempt(() => s.control({ action: 'projects' })) }))
check('the other tab learns of it from its next call: 401 with the fixed sentence', lost.relay.status === 401 && lost.relay.code === 'unauthorized' && lost.control.status === 401, { relay: { status: lost.relay.status, title: lost.relay.title }, control: lost.control.status })
const stillBob = await inPage(bobPage, async (s, attempt) => (await attempt(() => s.v1('GET', '/projects'))).status)
check('the other person stays signed in', stillBob === 200, { status: stillBob })
// A tab that was left on Sign in while the person signs in elsewhere.
const stale = await alice.newPage()
await stale.goto(consoleUrl + '#/branches', { waitUntil: 'load' }); await ready(stale)
const staleTrail = []
stale.on('framenavigated', (frame) => { if (frame === stale.mainFrame()) staleTrail.push(new URL(frame.url()).origin) })
// The tab that lost its session signs in again in a small window and keeps
// what it had open. The provider's own session is still open, so the window
// asks nothing and closes by itself.
await second.evaluate(() => { window.__draft = 'select 1 -- not saved'; window.__loads = performance.getEntriesByType('navigation').length })
const secondTrail = []
second.on('framenavigated', (frame) => { if (frame === second.mainFrame()) secondTrail.push(frame.url()) })
const [small] = await Promise.all([second.waitForEvent('popup'), second.evaluate(() => { window.__renewed = window.__spike.renew().then((session) => session.authenticated) })])
const prompted = await Promise.race([
  small.locator('#username').waitFor({ timeout: 20000 }).then(() => true, () => false),
  small.waitForEvent('close', { timeout: 20000 }).then(() => false),
])
notes.signInAfterSignOutAsksForPassword = prompted
const renewed = await second.evaluate(async () => {
  const s = window.__spike
  const authenticated = await Promise.race([window.__renewed, new Promise((done) => setTimeout(() => done('timeout'), 15000))])
  let status = 200
  try { await s.v1('GET', '/projects') } catch (e) { status = e.status }
  return { authenticated, status, draft: window.__draft }
})
check('signing in again in a small window keeps the page: nothing reloads, calls work again', renewed.authenticated === true && renewed.status === 200 && renewed.draft === 'select 1 -- not saved' && secondTrail.length === 0 && small.isClosed(), { ...renewed, navigations: secondTrail.length, windowClosed: small.isClosed(), askedForPassword: prompted })

await stale.getByRole('button', { name: /single sign-on/ }).click()
await stale.waitForFunction(() => window.__spike?.session?.authenticated === true && location.hash === '#/branches', null, { timeout: 20000 }).catch(() => {})
const entered = await state(stale)
check('a Sign in page left open enters without a second trip once the person has signed in elsewhere', entered.session.authenticated === true && entered.hash === '#/branches' && !staleTrail.includes(provider), { hash: entered.hash, wentToProvider: staleTrail.includes(provider) })

// A Sign in page whose five-minute binding is gone.
const late = await person()
const latePage = await late.newPage()
await latePage.goto(consoleUrl, { waitUntil: 'load' }); await ready(latePage)
const oldBinding = await latePage.evaluate(() => fetch('/auth/v1/context', { credentials: 'same-origin' }).then((r) => r.json()).then((b) => b.csrf))
await late.clearCookies()
const oldPost = await latePage.evaluate((csrf) => fetch('/auth/v1/login', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'csrf=' + csrf, redirect: 'manual' }).then(async (r) => ({ status: r.status, text: r.status ? await r.text() : '' })), oldBinding)
await latePage.getByRole('button', { name: /single sign-on/ }).click()
const reached = await latePage.locator('#username').waitFor({ timeout: 20000 }).then(() => true, () => false)
check('an expired binding is a bare 403 from the server; asking for a fresh one first avoids it', oldPost.status === 403 && reached, { oldBinding: oldPost, reachedProvider: reached })
await late.close()

// Two things that can go wrong around the small window, in a browser with no
// provider session, so the provider asks for the password.
const fresh2 = await person()
const waiting = await fresh2.newPage()
await waiting.goto(consoleUrl + '#/home', { waitUntil: 'load' }); await ready(waiting)
{
  const [small] = await Promise.all([waiting.waitForEvent('popup'), waiting.evaluate(() => { window.__renewed = window.__spike.renew().then((session) => session.authenticated) })])
  await small.locator('#username').waitFor({ timeout: 20000 })
  await small.close() // the person gives up
  const gaveUp = await waiting.evaluate(() => Promise.race([window.__renewed, new Promise((done) => setTimeout(() => done('timeout'), 8000))]))
  check('closing the sign-in window is noticed and leaves the page signed out', gaveUp === false, { resolved: gaveUp })
}
{
  // A sign-in is bound to a cookie that every signed-out GET /auth/v1/context
  // replaces. A second tab loading the console during the trip breaks it.
  await waiting.reload({ waitUntil: 'load' }); await ready(waiting)
  await waiting.getByRole('button', { name: /single sign-on/ }).click()
  await waiting.locator('#username').waitFor({ timeout: 20000 })
  const other = await fresh2.newPage()
  await other.goto(consoleUrl, { waitUntil: 'load' }); await ready(other)
  await waiting.locator('#username').fill('bob')
  await waiting.locator('#password').fill(fixture.password)
  const [answer] = await Promise.all([waiting.waitForResponse((r) => new URL(r.url()).pathname === '/auth/v1/callback', { timeout: 20000 }), waiting.locator('#kc-login').click()])
  const body = await answer.text().catch(() => '')
  notes.signInBrokenByAnotherTab = { status: answer.status(), body }
  check('finding: a second signed-out tab opened during sign-in makes the first one fail with a bare 403', answer.status() === 403, notes.signInBrokenByAnotherTab)
  await other.close()
}
await fresh2.close()

if (DEV) {
  // The small window, started from the development page. It ends on the
  // binary's origin and cannot report, so the page's own watch closes it.
  const devContext = await person()
  const devPage = await devContext.newPage()
  await devPage.goto(DEV + '/#/sync', { waitUntil: 'load' }); await ready(devPage)
  await devPage.evaluate(() => { window.__draft = 'not saved' })
  const [small] = await Promise.all([devPage.waitForEvent('popup'), devPage.evaluate(() => { window.__renewed = window.__spike.renew().then((session) => session.authenticated) })])
  await small.locator('#username').fill('bob', { timeout: 20000 })
  await small.locator('#password').fill(fixture.password)
  await small.locator('#kc-login').click()
  const devRenewed = await devPage.evaluate(() => Promise.race([window.__renewed, new Promise((done) => setTimeout(() => done('timeout'), 20000))]))
  const devDraft = await devPage.evaluate(() => window.__draft).catch(() => null)
  check('the small window also works from the development page', devRenewed === true && small.isClosed() && devDraft === 'not saved', { authenticated: devRenewed, windowClosed: small.isClosed(), pageKept: devDraft === 'not saved' })
  await devContext.close()
}

if (DEV) {
  // Signed out, starting from the development page.
  const fresh = await person()
  const dev = await fresh.newPage()
  await dev.goto(DEV + '/#/branches', { waitUntil: 'load' }); await ready(dev)
  const start = await state(dev)
  await dev.getByRole('button', { name: /single sign-on/ }).click()
  await dev.locator('#username').fill('bob', { timeout: 20000 })
  await dev.locator('#password').fill(fixture.password)
  await dev.locator('#kc-login').click()
  await dev.waitForURL((url) => url.pathname === '/auth/v1/console', { timeout: 20000 }); await ready(dev)
  const landed = await state(dev)
  await dev.goto(DEV + '/#/branches', { waitUntil: 'load' }); await ready(dev)
  const back = await state(dev)
  notes.devSignIn = { startedSignedOut: start.session.authenticated === false, landedOn: new URL(landed.href).origin, landedRoute: landed.hash, devAfter: back.session.authenticated }
  check('sign-in started on the development page ends on the binary, and the development page is then signed in', start.session.authenticated === false && new URL(landed.href).origin === GOVERNED && landed.session.authenticated && back.session.authenticated === true, notes.devSignIn)
  await fresh.close()
}

check('no content security violation on a console page during the run', violations.length === 0, violations.slice(0, 5))
check('no page error during the run', errors.length === 0, errors.slice(0, 5))
await browser.close()
writeFileSync(join(outDir, 'governed-report.json'), JSON.stringify({ checks, notes }, null, 1))
const failed = checks.filter((c) => !c.pass)
console.log(`\n${checks.length - failed.length} of ${checks.length} checks passed`)
process.exit(failed.length ? 1 : 0)
