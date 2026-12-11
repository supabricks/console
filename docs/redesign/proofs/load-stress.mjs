// Loads the first page many times and counts requests the server did not answer.
//   BIN PROJECT SUPABRICKS_DATA_DIR GOVERNED  node load-stress.mjs <loads> [tabs]
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
const { BIN, PROJECT, GOVERNED } = process.env
const loads = Number(process.argv[2] ?? 30), tabs = Number(process.argv[3] ?? 1)
const launch = () => JSON.parse(execFileSync(BIN, ['console', '--no-open', '--project', PROJECT], { env: process.env, encoding: 'utf8' }).trim().split('\n').at(-1)).url
const b = await chromium.launch({ channel: 'chrome', headless: true })
for (const where of ['local', 'governed']) {
  const c = await b.newContext()
  const failures = {}, stats = { requests: 0, failed: 0, notBooted: 0, loads: 0 }
  const pages = []
  for (let i = 0; i < tabs; i++) {
    const p = await c.newPage()
    p.on('request', () => stats.requests++)
    p.on('requestfailed', (r) => { const why = r.failure()?.errorText ?? '?'; if (why === 'net::ERR_ABORTED') return; stats.failed++; failures[why] = (failures[why] ?? 0) + 1 })
    pages.push(p)
  }
  await pages[0].goto(where === 'local' ? launch() : GOVERNED + '/auth/v1/console', { waitUntil: 'load' })
  await pages[0].waitForFunction(() => window.__spike?.session, null, { timeout: 15000 }).catch(() => {})
  const url = pages[0].url()
  for (let i = 0; i < loads; i++) {
    await Promise.all(pages.map(async (p) => {
      await p.goto('about:blank'); await p.goto(url, { waitUntil: 'load' }).catch(() => {})
      const ok = await p.waitForFunction(() => window.__spike?.session && document.querySelector('#root')?.children.length > 0, null, { timeout: 8000 }).then(() => true, () => false)
      stats.loads++; if (!ok) stats.notBooted++
    }))
  }
  console.log(where, `tabs ${tabs}`, JSON.stringify(stats), JSON.stringify(failures))
  await c.close()
}
await b.close()
