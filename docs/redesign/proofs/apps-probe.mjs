// Phase 0 proof 0.7: two apps in one build. Loads a served console in both
// profiles and records which app started, which stylesheets and scripts the
// browser fetched, and a fingerprint of the page (structure and computed
// styles) to compare with the current console built alone.
//
//   BIN=<binary> PROJECT=<project dir> SUPABRICKS_DATA_DIR=<data dir> GOVERNED=http://127.0.0.1:<port> \
//   DIST=<the served build> LOCAL_APP=new|current GOVERNED_APP=new|current \
//   node apps-probe.mjs <label> <outDir> [label of the reference capture]
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const [, , label, outDir, refLabel] = process.argv
const { BIN, PROJECT, GOVERNED, DIST, LOCAL_APP, GOVERNED_APP } = process.env
mkdirSync(outDir, { recursive: true })
const launch = () => JSON.parse(execFileSync(BIN, ['console', '--no-open', '--project', PROJECT], { env: process.env, encoding: 'utf8' }).trim().split('\n').at(-1)).url
const checks = []
const check = (where, name, pass, evidence) => { checks.push({ label, where, name, pass: !!pass, evidence }); console.log(`${pass ? 'PASS' : 'FAIL'} [${label} ${where}] ${name}${evidence === undefined ? '' : ' :: ' + JSON.stringify(evidence).slice(0, 300)}`) }

// Find each app's entry chunk and stylesheet in the build by what only it contains.
const assets = readdirSync(join(DIST, 'assets'))
const holding = (ext, marker) => assets.filter((f) => f.endsWith(ext) && readFileSync(join(DIST, 'assets', f), 'utf8').includes(marker))
const build = {
  files: assets.length + readdirSync(DIST).filter((f) => f !== 'assets' && f !== 'console.json').length,
  currentEntry: holding('.js', 'Unable to refresh the project'),
  newEntry: holding('.js', '__spike'),
  newCss: holding('.css', '--tw-'),
  currentCss: assets.filter((f) => f.endsWith('.css')).filter((f) => !holding('.css', '--tw-').includes(f) && !holding('.css', '.jp-Notebook').includes(f)),
}

const PROPS = ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'border-top-width', 'border-top-color', 'border-top-style', 'border-radius', 'margin-top', 'margin-bottom', 'padding-top', 'padding-left', 'display', 'box-sizing', 'text-decoration-line', 'cursor', 'text-align', 'text-transform', 'letter-spacing']
const capture = (props) => ({
  title: document.title,
  scheme: document.querySelector('meta[name="color-scheme"]')?.content ?? null,
  sheets: [...document.styleSheets].map((s) => s.href?.split('/').pop() ?? 'inline'),
  styleElements: document.querySelectorAll('style').length,
  spike: typeof window.__spike === 'object',
  elements: [...document.querySelectorAll('body *')].map((el) => { const s = getComputedStyle(el); return [el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).join('.') : ''), props.map((p) => s.getPropertyValue(p))] }),
})

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const out = { label, build }
for (const where of ['local', 'governed']) {
  const expected = where === 'local' ? LOCAL_APP : GOVERNED_APP
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
  const violations = [], errors = [], fetched = []
  await context.exposeFunction('__cspReport', (v) => violations.push(v))
  await context.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => window.__cspReport({ directive: e.effectiveDirective, blocked: e.blockedURI, source: e.sourceFile })))
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  page.on('pageerror', (e) => errors.push('pageerror ' + e.message.slice(0, 200)))
  const refused = []
  page.on('response', (r) => { if (r.status() >= 400) refused.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  const order = []
  page.on('request', (r) => { const u = new URL(r.url()); order.push(`${r.method()} ${u.pathname}`); if (u.pathname.startsWith('/assets/')) fetched.push(u.pathname.split('/').pop()) })
  await page.goto(where === 'local' ? launch() : `${GOVERNED}/auth/v1/console`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => document.querySelector('#root')?.children.length > 0, null, { timeout: 20000 })
  await page.waitForTimeout(2500)
  const seen = await page.evaluate(capture, PROPS)
  await page.screenshot({ path: join(outDir, `${label}-${where}.png`) })
  const got = { ...seen, fetched, css: fetched.filter((f) => f.endsWith('.css')), scripts: fetched.filter((f) => f.endsWith('.js')).length, bytes: fetched.reduce((n, f) => n + readFileSync(join(DIST, 'assets', f)).length, 0), url: page.url().replace(/[0-9a-f]{64}/, '<token>') }
  out[where] = got

  const cssKinds = got.css.map((f) => (build.newCss.includes(f) ? 'new' : build.currentCss.includes(f) ? 'current' : 'other'))
  const other = expected === 'new' ? 'current' : 'new'
  check(where, `the ${expected} app started`, expected === 'new' ? got.spike : !got.spike && got.title === 'Supabricks · Local console', { title: got.title, scheme: got.scheme, elements: got.elements.length })
  check(where, `only the ${expected} app's stylesheet was fetched`, cssKinds.length > 0 && cssKinds.every((k) => k === expected), { fetched: got.css, kinds: cssKinds, inBuild: { new: build.newCss, current: build.currentCss } })
  check(where, `no script of the ${other} app was fetched`, !build[`${other}Entry`].some((f) => fetched.includes(f)), { otherEntryInBuild: build[`${other}Entry`], scriptsFetched: got.scripts, kilobytes: Math.round(got.bytes / 1024) })
  check(where, 'no content security violation, no console error', violations.length === 0 && errors.length === 0, { violations: violations.slice(0, 3), errors: errors.slice(0, 3), refused })

  if (where === 'local' && expected === 'new') {
    const exchange = order.indexOf('POST /api/session'), app = order.findIndex((r) => build.newEntry.some((f) => r.endsWith('/' + f)))
    check(where, 'the launch token is exchanged before the app chunk is requested, and is gone from the address', exchange >= 0 && exchange < app && !/launch=/.test(got.url), { requestNumber: { exchange: exchange + 1, appChunk: app + 1 }, address: got.url })
  }
  if (refLabel && expected === 'current' && existsSync(join(outDir, `${refLabel}.json`))) {
    const ref = JSON.parse(readFileSync(join(outDir, `${refLabel}.json`), 'utf8'))[where]
    const diffs = []
    for (let i = 0; i < Math.max(ref.elements.length, got.elements.length); i++) {
      const a = ref.elements[i], b = got.elements[i]
      if (!a || !b || a[0] !== b[0]) { diffs.push({ at: i, reference: a?.[0] ?? null, here: b?.[0] ?? null }); break }
      a[1].forEach((v, p) => { if (v !== b[1][p]) diffs.push({ element: a[0].slice(0, 50), prop: PROPS[p], reference: v, here: b[1][p] }) })
    }
    check(where, 'same page as the current console built alone (every element, 21 computed styles each)', diffs.length === 0 && ref.title === got.title && ref.scheme === got.scheme, { elements: got.elements.length, referenceElements: ref.elements.length, differences: diffs.length, first: diffs.slice(0, 4), title: [ref.title, got.title], scheme: [ref.scheme, got.scheme] })
  }
  await context.close()
}
await browser.close()
writeFileSync(join(outDir, `${label}.json`), JSON.stringify(out))
writeFileSync(join(outDir, `${label}-checks.json`), JSON.stringify(checks, null, 1))
const failed = checks.filter((c) => !c.pass)
console.log(`${label}: ${checks.length - failed.length} of ${checks.length} checks passed; build has ${build.files} files`)
process.exit(failed.length ? 1 : 0)
