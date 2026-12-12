// Phase 0 proof 0.9: how long a governed browser session lasts, and what the
// page sees when it ends. Takes a little over the provider's access token
// lifetime (five minutes on a default Keycloak realm).
//
//   GOVERNED=http://127.0.0.1:<port> FIXTURE=<work>/idp/fixture.json node governed-expiry.mjs <outDir>
import { chromium } from 'playwright-core'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
const [, , outDir] = process.argv
const { GOVERNED, FIXTURE } = process.env
const fixture = JSON.parse(readFileSync(FIXTURE, 'utf8'))
mkdirSync(outDir, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const context = await browser.newContext({ ignoreHTTPSErrors: true })
const page = await context.newPage()
const ready = () => page.waitForFunction(() => !!window.__spike && !!document.querySelector('#root')?.firstChild, null, { timeout: 20000 })
await page.goto(GOVERNED + '/auth/v1/console#/databases', { waitUntil: 'load' }); await ready()
await page.getByRole('button', { name: /single sign-on/ }).click()
await page.locator('#username').fill('alice', { timeout: 20000 })
await page.locator('#password').fill(fixture.password)
await page.locator('#kc-login').click()
await page.waitForURL((url) => url.origin === GOVERNED && url.pathname === '/auth/v1/console', { timeout: 20000 }); await ready()
const signedInAt = Date.now()
const call = () => page.evaluate(async () => {
  const s = window.__spike
  const context = await fetch('/auth/v1/context', { credentials: 'same-origin' }).then((r) => r.json())
  let status = 200
  try { await s.v1('GET', '/projects') } catch (e) { status = e.status }
  return { status, authenticated: context.authenticated, expiresIn: context.context ? Math.round((context.context.expires_ms - Date.now()) / 1000) : null }
})
const samples = []
let ended = null
while (Date.now() - signedInAt < 420_000) {
  const sample = { after: Math.round((Date.now() - signedInAt) / 1000), ...(await call()) }
  samples.push(sample); console.log(JSON.stringify(sample))
  if (sample.status === 401) { ended = sample.after; break }
  // Poll every 20 s, and every 2 s close to the announced end.
  await new Promise((done) => setTimeout(done, sample.expiresIn !== null && sample.expiresIn < 25 ? 2000 : 20000))
}
const cookies = (await context.cookies(GOVERNED + '/auth/v1/context')).filter((c) => c.name.startsWith('sb_')).map((c) => ({ name: c.name.replace(/_[0-9a-f]{16}$/, ''), secondsLeft: Math.round(c.expires - Date.now() / 1000) }))
// Sign in again from the page that lost its session, in a small window.
let again = null
if (ended !== null) {
  await page.evaluate(() => { window.__draft = 'not saved' })
  let navigations = 0
  page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) navigations++ })
  const [small] = await Promise.all([page.waitForEvent('popup'), page.evaluate(() => { window.__renewed = window.__spike.renew().then((session) => session.authenticated) })])
  const prompted = await Promise.race([
    small.locator('#username').waitFor({ timeout: 20000 }).then(() => true, () => false),
    small.waitForEvent('close', { timeout: 20000 }).then(() => false),
  ])
  const authenticated = prompted ? null : await page.evaluate(() => window.__renewed)
  again = { prompted, authenticated, draftKept: (await page.evaluate(() => window.__draft)) === 'not saved', navigations, ...(prompted ? {} : await call()) }
}
const report = { samples, endedAfterSeconds: ended, cookiesAtEnd: cookies, signInAgain: again }
writeFileSync(join(outDir, 'governed-expiry.json'), JSON.stringify(report, null, 1))
console.log(JSON.stringify({ endedAfterSeconds: ended, cookiesAtEnd: cookies, signInAgain: again }))
await browser.close()
process.exit(ended !== null && again?.authenticated === true && again.status === 200 && again.draftKept && again.navigations === 0 ? 0 : 1)
