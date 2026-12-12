// Usage: BASE=http://127.0.0.1:PORT/ [ENTRY=/auth/v1/console] node csp-probe.mjs <routes.json> <outDir>
// Loads every route of the built prototype from a real console server, exercises
// overlays, and records every Content-Security-Policy violation and failed request.
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [, , listPath, outDir] = process.argv
const base = process.env.BASE
const entry = process.env.ENTRY ?? '/'
const routes = JSON.parse(readFileSync(listPath, 'utf8'))
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })
const violations = [], failed = [], consoleErrors = [], external = []
let current = { route: '', step: '' }
await context.exposeFunction('__cspReport', (v) => violations.push({ ...current, ...v }))
await context.addInitScript(() => {
  document.addEventListener('securitypolicyviolation', (e) => {
    window.__cspReport({
      directive: e.effectiveDirective, blocked: e.blockedURI, source: e.sourceFile,
      line: e.lineNumber, column: e.columnNumber, sample: e.sample, disposition: e.disposition,
    })
  })
})
const page = await context.newPage()
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push({ ...current, text: m.text().slice(0, 400) }) })
page.on('pageerror', (e) => consoleErrors.push({ ...current, text: `pageerror ${e.message}`.slice(0, 400) }))
page.on('requestfailed', (r) => failed.push({ ...current, url: r.url(), why: r.failure()?.errorText }))
page.on('response', (r) => { if (r.status() >= 400) failed.push({ ...current, url: r.url(), status: r.status() }) })
page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol !== 'data:' && u.origin !== new URL(base).origin) external.push({ ...current, url: r.url() }) })

const origin = new URL(base).origin
const url = (route) => `${origin}${entry}#${route}`
const step = async (name, fn) => {
  current = { ...current, step: name }
  try { await fn() } catch { /* a probe that finds nothing to click is not a failure */ }
  current = { ...current, step: 'idle' }
}
const escape = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(150) }
const visible = async (locator) => (await locator.count()) > 0 && (await locator.first().isVisible())

const observations = []
for (const { route } of routes) {
  current = { route, step: 'load' }
  await page.goto(url(route), { waitUntil: 'load' })
  await page.reload({ waitUntil: 'networkidle' })
  await page.waitForTimeout(500)
  const seen = await page.evaluate(() => ({
    hash: location.hash,
    h1: document.querySelector('h1')?.textContent ?? null,
    mainText: (document.querySelector('main')?.innerText ?? document.body.innerText).trim().length,
    styleElements: document.querySelectorAll('style').length,
    styleAttributes: document.querySelectorAll('[style]').length,
    nonce: document.querySelector('meta[name="supabricks-style-nonce"]')?.content?.length ?? 0,
    font: getComputedStyle(document.body).fontFamily.slice(0, 40),
    fontsLoaded: [...document.fonts].filter((f) => f.status === 'loaded').length,
  }))
  const did = {}
  await step('command palette', async () => {
    await page.keyboard.press('Control+k'); await page.waitForTimeout(350)
    did.palette = await visible(page.locator('[role=dialog]'))
    did.paletteScrollLocked = await page.evaluate(() => getComputedStyle(document.body).overflow)
    await escape()
  })
  await step('select', async () => {
    const trigger = page.locator('main [role=combobox]').first()
    if (!(await visible(trigger))) return
    await trigger.click({ timeout: 1500 }); await page.waitForTimeout(300)
    did.select = await visible(page.locator('[role=listbox]'))
    await escape()
  })
  await step('menu', async () => {
    const trigger = page.locator('main [aria-haspopup=menu]').first()
    if (!(await visible(trigger))) return
    await trigger.click({ timeout: 1500 }); await page.waitForTimeout(300)
    did.menu = await visible(page.locator('[role=menu]'))
    await escape()
  })
  await step('dialog', async () => {
    const trigger = page.locator('main [aria-haspopup=dialog]').first()
    if (!(await visible(trigger))) return
    await trigger.click({ timeout: 1500 }); await page.waitForTimeout(350)
    did.dialog = await visible(page.locator('[role=dialog], [role=alertdialog]'))
    await escape()
  })
  await step('tooltip', async () => {
    const trigger = page.locator('main button[data-slot=tooltip-trigger], header button[data-slot=tooltip-trigger]').first()
    if (!(await visible(trigger))) return
    await trigger.hover({ timeout: 1500 }); await page.waitForTimeout(400)
    did.tooltip = await visible(page.locator('[role=tooltip]'))
    await page.mouse.move(5, 5)
  })
  await step('row sheet', async () => {
    const row = page.locator('main tbody tr.cursor-pointer').first()
    if (!(await visible(row))) return
    await row.click({ timeout: 1500 }); await page.waitForTimeout(400)
    did.sheet = await visible(page.locator('[role=dialog]'))
    await escape()
  })
  await step('toast', async () => {
    const copy = page.locator('main button[aria-label^="Copy"], main button:has-text("Copy")').first()
    if (!(await visible(copy))) return
    await copy.click({ timeout: 1500 }); await page.waitForTimeout(500)
    did.toast = await visible(page.locator('[data-sonner-toast]'))
  })
  observations.push({ route, ...seen, did })
}

// Targeted captures of the overlays that depend on injected style elements.
const shot = async (name) => page.screenshot({ path: join(outDir, name) })
current = { route: '/databases/app/connect', step: 'capture toast' }
await page.goto(url('/databases/app/connect'), { waitUntil: 'networkidle' }); await page.reload({ waitUntil: 'networkidle' })
try { await page.locator('main button[aria-label^="Copy"], main button:has-text("Copy")').first().click({ timeout: 2000 }); await page.waitForTimeout(600) } catch {}
const toast = await page.evaluate(() => {
  const el = document.querySelector('[data-sonner-toast]'); if (!el) return null
  const s = getComputedStyle(el); const r = el.getBoundingClientRect()
  return { position: s.position, x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), viewport: [innerWidth, innerHeight] }
})
await shot('toast.png')
current = { route: '/databases', step: 'capture dialog' }
await page.goto(url('/databases'), { waitUntil: 'networkidle' }); await page.reload({ waitUntil: 'networkidle' })
try { await page.getByRole('button', { name: /New database|Provision/ }).first().click({ timeout: 2000 }); await page.waitForTimeout(500) } catch {}
const dialog = await page.evaluate(() => ({ open: !!document.querySelector('[role=dialog]'), bodyOverflow: getComputedStyle(document.body).overflow, bodyAttr: document.body.getAttribute('data-scroll-locked') }))
await shot('dialog.png')
try { await page.locator('[role=dialog] [role=combobox]').first().click({ timeout: 1500 }); await page.waitForTimeout(400) } catch {}
await shot('dialog-select.png')
await escape(); await escape()
current = { route: '/sql', step: 'capture select' }
await page.goto(url('/sql'), { waitUntil: 'networkidle' }); await page.reload({ waitUntil: 'networkidle' })
try { await page.locator('main [role=combobox]').first().click({ timeout: 2000 }); await page.waitForTimeout(400) } catch {}
await shot('select.png')
await escape()
current = { route: '/databases/app/observability', step: 'capture chart' }
await page.goto(url('/databases/app/observability'), { waitUntil: 'networkidle' }); await page.reload({ waitUntil: 'networkidle' })
await page.waitForTimeout(800)
const chart = await page.evaluate(() => ({ svgs: document.querySelectorAll('.recharts-surface').length, paths: document.querySelectorAll('.recharts-surface path').length }))
try { const s = page.locator('.recharts-surface').first(); const b = await s.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(400) } catch {}
const chartTooltip = await page.evaluate(() => { const t = document.querySelector('.recharts-tooltip-wrapper'); return t ? { visibility: getComputedStyle(t).visibility, transform: getComputedStyle(t).transform !== 'none' } : null })
await shot('chart.png')

await browser.close()
const report = { base: origin, entry, routes: routes.length, violations, failed, consoleErrors, external, observations, toast, dialog, chart, chartTooltip }
writeFileSync(join(outDir, 'report.json'), JSON.stringify(report, null, 1))
const byKey = {}
for (const v of violations) { const k = `${v.directive} | ${v.blocked} | ${(v.source ?? '').replace(origin, '')}:${v.line}:${v.column}`; (byKey[k] ??= { count: 0, steps: new Set(), routes: new Set() }); byKey[k].count++; byKey[k].steps.add(v.step); byKey[k].routes.add(v.route) }
console.log(JSON.stringify({
  routes: routes.length, violations: violations.length, failed: failed.length, consoleErrors: consoleErrors.length, external: external.length,
  byKey: Object.fromEntries(Object.entries(byKey).map(([k, v]) => [k, { count: v.count, steps: [...v.steps], routes: v.routes.size }])),
  toast, dialog, chart, chartTooltip,
}, null, 1))
