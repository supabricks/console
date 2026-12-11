// Phase 0 proof 0.9: the current console, started by the combined build's
// start-up script, signs in through the provider and shows its pages.
//
//   GOVERNED=http://127.0.0.1:<port> FIXTURE=<work>/idp/fixture.json node governed-current.mjs <outDir>
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
const [, , outDir] = process.argv
const { GOVERNED, FIXTURE } = process.env
const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8'))
mkdirSync(outDir, { recursive: true })
const checks = []
const check = (name, pass, evidence) => { checks.push({ name, pass: !!pass, evidence }); console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${evidence === undefined ? '' : ' :: ' + JSON.stringify(evidence).slice(0, 300)}`) }
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ ignoreHTTPSErrors: true, viewport: { width: 1440, height: 900 } })
const violations = [], errors = [], fetched = [], refused = []
await context.exposeFunction('__cspReport', (v) => violations.push(v))
await context.addInitScript(() => { if (location.protocol === 'http:') document.addEventListener('securitypolicyviolation', (e) => window.__cspReport({ directive: e.effectiveDirective, blocked: e.blockedURI })) })
const page = await context.newPage()
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
page.on('request', (r) => { const u = new URL(r.url()); if (u.origin === GOVERNED && u.pathname.startsWith('/assets/')) fetched.push(u.pathname.split('/').pop()) })
page.on('response', (r) => { const u = new URL(r.url()); if (u.origin === GOVERNED && r.status() >= 400) refused.push(`${r.status()} ${u.pathname}`) })
await page.goto(GOVERNED + '/auth/v1/console', { waitUntil: 'load' })
await page.getByRole('button', { name: 'Sign in', exact: true }).click()
await page.locator('#username').fill('alice', { timeout: 20000 })
await page.locator('#password').fill(fixture.password)
await page.locator('#kc-login').click()
await page.getByRole('button', { name: 'Sign out', exact: true }).waitFor({ timeout: 20000 })
const seen = await page.evaluate(() => ({ title: document.title, spike: typeof window.__spike, sheets: [...document.styleSheets].map((s) => s.href?.split('/').pop() ?? 'inline'), tailwind: getComputedStyle(document.documentElement).getPropertyValue('--tw-border-style') !== '' || [...document.styleSheets].some((s) => { try { return [...s.cssRules].some((r) => r.cssText.includes('--tw-')) } catch { return false } }) }))
check('the current console signs in through the provider on the combined build', seen.title === 'Supabricks · Local console' && seen.spike === 'undefined', { title: seen.title })
check('none of the new console\'s styles are loaded', seen.sheets.length >= 1 && !seen.tailwind, { sheets: seen.sheets.length, newConsoleStyles: seen.tailwind })
// Choose a project, then open every page its navigation offers.
const project = page.getByLabel('Project', { exact: true })
const projects = await project.locator('option').count()
if (projects > 1) { await project.selectOption({ index: 1 }); await page.waitForTimeout(1500) }
const names = await page.getByRole('navigation').getByRole('button').allTextContents()
const pages = []
for (const name of names) {
  await page.getByRole('navigation').getByRole('button', { name, exact: true }).click()
  await page.waitForTimeout(1200)
  pages.push({ name, heading: await page.locator('h1').first().textContent().catch(() => null), elements: await page.locator('body *').count() })
}
check('with a project chosen, each page in its navigation opens with its heading', projects > 1 && names.length >= 3 && pages.every((p) => p.heading === p.name && p.elements > 10), pages)
await page.screenshot({ path: join(outDir, 'governed-current.png') })
check('no request to the console was refused after sign-in', refused.filter((r) => !r.endsWith('/auth/v1/control')).length === 0, refused.slice(0, 8))
check('no content security violation and no page error', violations.length === 0 && errors.length === 0, { violations: violations.slice(0, 3), errors: errors.slice(0, 3) })
await browser.close()
writeFileSync(join(outDir, 'governed-current.json'), JSON.stringify({ checks, pages, fetched: [...new Set(fetched)].length, refused }, null, 1))
const failed = checks.filter((c) => !c.pass)
console.log(`\n${checks.length - failed.length} of ${checks.length} checks passed`)
process.exit(failed.length ? 1 : 0)
