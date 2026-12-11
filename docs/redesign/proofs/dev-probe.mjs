// Phase 0 proof 0.5: the dev loop. `vite dev` with the dev-backend plugin in
// front of a running supabricks binary. Needs a running project (serve.sh) and
// two dev servers, one per profile.
//
//   BIN=<binary> PLATFORM=<platform checkout> PROJECT=<project dir> SUPABRICKS_DATA_DIR=<data dir> \
//   GOVERNED=http://127.0.0.1:<port> DEV=http://127.0.0.1:<port> DEVGOV=http://127.0.0.1:<port> \
//   SRC=<prototype dir> node dev-probe.mjs <outDir>
import { chromium } from 'playwright-core'
import http from 'node:http'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [, , outDir] = process.argv
const { BIN, PLATFORM, PROJECT, GOVERNED, DEV, DEVGOV, SRC } = process.env
mkdirSync(outDir, { recursive: true })
const cli = (...args) => execFileSync(BIN, [...args, '--project', PROJECT], { env: process.env, encoding: 'utf8', timeout: 240000 })
const launch = () => new URL(JSON.parse(cli('console', '--no-open').trim().split('\n').at(-1)).url)
const checks = []
const check = (group, name, pass, evidence) => { checks.push({ group, name, pass: !!pass, evidence }); console.log(`${pass ? 'PASS' : 'FAIL'} [${group}] ${name}${evidence === undefined ? '' : ' :: ' + JSON.stringify(evidence).replace(/[0-9a-f]{64}/g, '<64hex>').slice(0, 330)}`) }
// A request with exactly the headers given, as a browser would send them.
const raw = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((resolve) => {
  const u = new URL(url)
  const request = http.request({ hostname: u.hostname, port: u.port, path: u.pathname, method, headers, setHost: false }, (reply) => {
    let text = ''; reply.on('data', (c) => (text += c)); reply.on('end', () => resolve({ status: reply.statusCode, text: text.slice(0, 200), csp: reply.headers['content-security-policy'] }))
  })
  request.on('upgrade', (reply, socket) => { socket.destroy(); resolve({ status: 101, text: 'upgraded' }) })
  request.on('error', (e) => resolve({ status: 0, text: e.message }))
  request.end(body)
})
const upgrade = { connection: 'Upgrade', upgrade: 'websocket', 'sec-websocket-version': '13', 'sec-websocket-key': 'dGhlIHNhbXBsZSBub25jZQ==', 'sec-websocket-protocol': 'v1.kernel.websocket.jupyter.org, sb.auth.none' }

// A. What the binary refuses when the browser's own headers arrive unchanged.
const binary = launch()
const devHost = new URL(DEV).host
const a1 = await raw(binary.origin + '/api/session', { headers: { host: devHost, 'x-supabricks-console': '1' } })
check('binary alone', 'Host of the dev server is refused', a1.status === 403 && /Unexpected console host/.test(a1.text), a1)
const a2 = await raw(binary.origin + '/api/session', { method: 'POST', headers: { host: binary.host, origin: DEV, 'x-supabricks-console': '1', 'content-type': 'application/json' }, body: JSON.stringify({ token: '0'.repeat(64) }) })
check('binary alone', 'Origin of the dev server is refused', a2.status === 403 && /Cross-origin/.test(a2.text), a2)
const a3 = await raw(binary.origin + '/api/session', { headers: { host: binary.host, 'sec-fetch-site': 'same-site', 'x-supabricks-console': '1' } })
const a4 = await raw(binary.origin + '/api/session', { headers: { host: binary.host, 'sec-fetch-site': 'same-origin', 'x-supabricks-console': '1' } })
check('binary alone', 'Sec-Fetch-Site: same-site is refused, same-origin is let through to the session check', a3.status === 403 && a4.status !== 403, { sameSite: a3, sameOrigin: a4 })
const a5 = await raw(binary.origin + '/api/notebooks/none/1/channels', { headers: { host: binary.host, origin: DEV, ...upgrade } })
check('binary alone', 'WebSocket with the dev origin is refused', a5.status === 403, a5)

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
const page = await context.newPage()
const errors = [], seen = [], external = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
page.on('request', (r) => { const u = new URL(r.url()); if (u.pathname.startsWith('/api/')) r.allHeaders().then((h) => seen.push({ url: u.pathname, site: h['sec-fetch-site'] ?? null, origin: h['origin'] ?? null, method: r.method() })).catch(() => {}); if (!['data:', 'blob:'].includes(u.protocol) && u.host !== devHost) external.push(r.url()) })
const ready = (p) => p.waitForFunction(() => window.__spike?.session, null, { timeout: 20000 })
const api = (fn, arg) => page.evaluate(async ([source, a]) => { try { return await (0, eval)(`(${source})`)(a) } catch (e) { return { error: true, status: e.status, code: e.code, message: e.message } } }, [fn.toString(), arg])

// B. The same things through the dev server.
await page.goto(DEV + '/__launch', { waitUntil: 'load' }); await ready(page)
const b1 = await page.evaluate(() => ({ url: location.href, session: window.__spike.session, modules: performance.getEntriesByType('resource').filter((r) => /\/src\/|\/@vite\//.test(r.name)).length }))
check('dev server', '/__launch signs in and the token leaves the address', b1.session.authenticated && !/launch=/.test(b1.url), b1)
check('dev server', 'the page is the unbundled dev build', b1.modules > 20, { sourceModules: b1.modules })
await page.reload({ waitUntil: 'load' }); await ready(page)
const b2 = await page.evaluate(() => window.__spike.session)
check('dev server', 'reload keeps the session (cookie passes through)', b2.authenticated, b2)

const projects = await api(() => window.__spike.v1('GET', '/projects'))
const mine = projects.data?.items.find((p) => p.source_id === 'src_' + b2.projectId.replaceAll('-', ''))
check('dev server', 'GET /api/v1/projects', projects.status === 200 && !!mine, { status: projects.status, project: mine?.id })
const name = 'dev' + Date.now().toString(36)
const made = await api(async ([P, name]) => {
  const s = window.__spike
  const operation = await s.start(P, (k) => s.v1('POST', `/projects/${P}/databases`, { body: { name }, key: k }), crypto.randomUUID())
  const done = await s.wait(P, operation, () => {})
  return { first: operation.state, final: done.state, error: done.error ?? null }
}, [mine?.id, name])
check('dev server', 'a write through /api/v1 (Origin rewritten, CSRF token) runs to the end', made.final === 'succeeded', made)
const legacy = await api(async () => {
  const session = await (await fetch('/api/session', { headers: { 'X-Supabricks-Console': '1' } })).json()
  const reply = await fetch('/api/notebooks/contents', { method: 'POST', headers: { 'X-Supabricks-Console': '1', 'X-Supabricks-CSRF': session.csrf, 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'list' }) })
  return { status: reply.status, body: (await reply.text()).slice(0, 160) }
})
check('dev server', 'a write to the older API is not refused for its origin', ![403, 409].includes(legacy.status) && !legacy.error, legacy)
const b6 = await raw(DEV + '/api/notebooks/none/1/channels', { headers: { host: devHost, origin: DEV, ...upgrade } })
check('dev server', 'a WebSocket upgrade passes the origin check and reaches the next one', b6.status !== 0 && !/exact console origin/.test(b6.text), b6)
await page.waitForTimeout(300)
const sites = [...new Set(seen.map((r) => r.site))], origins = [...new Set(seen.map((r) => `${r.method} ${r.origin}`))]
check('dev server', 'the browser itself sends Sec-Fetch-Site: same-origin, so it needs no rewrite', sites.length === 1 && sites[0] === 'same-origin', { sites, origins, requests: seen.length })

// Hot reload keeps the page and the session.
const file = join(SRC, 'src/spike/notebook/SpikeNotebook.tsx'), original = readFileSync(file, 'utf8')
await page.goto(DEV + '/#/spike/notebook'); await page.waitForSelector('[data-spike-notebook]'); await page.waitForTimeout(1500)
await page.evaluate(() => { window.__marker = 'kept' })
let hot
try {
  writeFileSync(file, original.replace('revenue-exploration.ipynb', 'edited-while-running.ipynb'))
  await page.waitForFunction(() => document.querySelector('[data-spike-notebook]')?.textContent.includes('edited-while-running.ipynb'), null, { timeout: 15000 })
  hot = await page.evaluate(() => ({ marker: window.__marker ?? null, authenticated: window.__spike.session.authenticated, cells: document.querySelectorAll('.jp-Cell').length }))
} catch (e) { hot = { error: e.message.slice(0, 120) } } finally { writeFileSync(file, original) }
check('dev server', 'an edit appears without a page load, and the session stays', hot.marker === 'kept' && hot.authenticated, hot)
await page.waitForFunction(() => document.querySelector('[data-spike-notebook]')?.textContent.includes('revenue-exploration.ipynb'), null, { timeout: 15000 }).catch(() => {})
const dev = await raw(DEV + '/', { headers: { host: devHost } })
check('dev server', 'the dev page carries no content security policy (so it cannot find violations)', dev.status === 200 && !dev.csp, { status: dev.status, csp: dev.csp ?? null })

// C. Governed, signed out.
if (DEVGOV && GOVERNED) {
  const govHost = new URL(DEVGOV).host
  const c0 = await raw(GOVERNED + '/auth/v1/context', { headers: { host: govHost } })
  check('governed', 'binary alone: Host of the dev server is refused', c0.status >= 400, c0)
  const c1 = await raw(GOVERNED + '/auth/v1/control', { method: 'POST', headers: { host: new URL(GOVERNED).host, origin: DEVGOV, 'content-type': 'application/json' }, body: '{"action":"projects"}' })
  const g = await context.newPage()
  await g.goto(DEVGOV + '/', { waitUntil: 'load' }); await ready(g)
  const c2 = await g.evaluate(() => window.__spike.session)
  check('governed', 'dev server: /auth/v1/context answers; the page knows it is governed and signed out', c2.profile === 'governed' && c2.authenticated === false, c2)
  const c3 = await g.evaluate(async () => { try { await window.__spike.control({ action: 'projects' }); return null } catch (e) { return { status: e.status, code: e.code, message: e.message } } })
  check('governed', 'dev server: a command reaches the session check (401), not the origin check', c3?.status === 401, { throughDevServer: c3, binaryAloneWithDevOrigin: c1 })
  await g.close()
}

check('dev server', 'no console error and no request outside the dev server', errors.length === 0 && external.length === 0, { errors: errors.slice(0, 4), external: external.slice(0, 3) })

// D. The runtime restarts and the console server moves to another port.
cli('down')
execFileSync(BIN, ['up', '--bundle', `${PLATFORM}/build/native/supabricks-engine-macos-arm64`, '--helpers', `${PLATFORM}/build/native`, '--project', PROJECT], { env: process.env, encoding: 'utf8', timeout: 240000 })
const stale = await api(() => window.__spike.v1('GET', '/projects'))
await page.goto(DEV + '/__launch', { waitUntil: 'load' }); await ready(page)
const d1 = await page.evaluate(() => window.__spike.session)
const moved = launch()
check('restart', 'after the runtime restarts, /__launch finds the new port without restarting the dev server', d1.authenticated && moved.port !== binary.port, { before: binary.port, after: moved.port, callBeforeSigningInAgain: { status: stale.status, code: stale.code, message: stale.message?.slice(0, 90) } })

await browser.close()
writeFileSync(join(outDir, 'dev-report.json'), JSON.stringify({ checks, requests: seen.slice(0, 60) }, null, 1))
const failed = checks.filter((c) => !c.pass)
console.log(`\n${checks.length - failed.length} of ${checks.length} checks passed`)
process.exit(failed.length ? 1 : 0)
