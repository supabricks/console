// Phase 0 proof 0.6: the JupyterLab notebook editor inside a page of the new
// design, under the real content security policy, in both themes and both
// profiles. Needs a running console (see serve.sh).
//
//   BIN=<supabricks binary> PROJECT=<project dir> SUPABRICKS_DATA_DIR=<data dir> \
//   GOVERNED=http://127.0.0.1:<port> node notebook-probe.mjs <outDir>
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

const [, , outDir] = process.argv
const { BIN, PROJECT, GOVERNED } = process.env
mkdirSync(outDir, { recursive: true })
const launch = () => JSON.parse(execFileSync(BIN, ['console', '--no-open', '--project', PROJECT], { env: process.env, encoding: 'utf8' })).url

const checks = []
const check = (where, name, pass, evidence) => { checks.push({ where, name, pass: !!pass, evidence }); console.log(`${pass ? 'PASS' : 'FAIL'} [${where}] ${name}${evidence === undefined ? '' : ' :: ' + JSON.stringify(evidence).slice(0, 300)}`) }
const browser = await chromium.launch({ channel: 'chrome', headless: true })

// Computed styles of every element in the shell, to detect JupyterLab's stylesheet leaking out of the notebook.
const fingerprint = () => {
  const props = ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'border-top-width', 'border-top-color', 'margin-top', 'margin-bottom', 'padding-top', 'padding-left', 'display', 'box-sizing', 'outline-style', 'cursor', 'overflow-x', 'text-decoration-line', 'list-style-type']
  return [...document.querySelectorAll('body *')].slice(0, 2500).map((el) => {
    const s = getComputedStyle(el)
    return { tag: el.tagName.toLowerCase(), cls: String(el.className?.baseVal ?? el.className).slice(0, 60), v: props.map((p) => s.getPropertyValue(p)) }
  })
}
const PROPS = ['font-family', 'font-size', 'font-weight', 'line-height', 'color', 'background-color', 'border-top-width', 'border-top-color', 'margin-top', 'margin-bottom', 'padding-top', 'padding-left', 'display', 'box-sizing', 'outline-style', 'cursor', 'overflow-x', 'text-decoration-line', 'list-style-type']

async function run(where, entryUrl, routeUrl, dark) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' })
  const violations = [], errors = [], external = []
  await context.exposeFunction('__cspReport', (v) => violations.push(v))
  await context.addInitScript((isDark) => {
    try { localStorage.setItem('sb-theme', isDark ? 'dark' : 'light') } catch {}
    document.addEventListener('securitypolicyviolation', (e) => window.__cspReport({ directive: e.effectiveDirective, blocked: e.blockedURI, source: e.sourceFile, line: e.lineNumber, column: e.columnNumber }))
  }, dark)
  const page = await context.newPage()
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 300)) })
  page.on('pageerror', (e) => errors.push(`pageerror ${e.message}`.slice(0, 300)))
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol !== 'data:' && u.origin !== new URL(routeUrl('/')).origin) external.push(r.url()) })

  await page.goto(entryUrl, { waitUntil: 'load' })
  // Let the session open before leaving the page: a reload in the middle of the exchange would spend the single-use link.
  await page.waitForFunction(() => window.__spike?.session, null, { timeout: 20000 })
  await page.goto(routeUrl('/overview'), { waitUntil: 'load' }); await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(600)
  const before = await page.evaluate(fingerprint)
  const sheetsBefore = await page.evaluate(() => ({ link: document.styleSheets.length, adopted: document.adoptedStyleSheets.length }))

  await page.evaluate(() => { location.hash = '#/spike/notebook' })
  await page.waitForFunction(() => document.querySelectorAll('.supabricks-notebook .jp-Cell').length >= 6, null, { timeout: 20000 })
  await page.waitForTimeout(900)
  await page.screenshot({ path: join(outDir, `${where}-loaded.png`) })

  const seen = await page.evaluate(() => {
    const q = (s) => document.querySelector(s)
    const cs = (el, p) => (el ? getComputedStyle(el).getPropertyValue(p) : null)
    const nb = q('.supabricks-notebook')
    const editor = q('.supabricks-notebook .jp-CodeCell .cm-editor')
    const md = q('.supabricks-notebook .jp-MarkdownCell .jp-RenderedHTMLCommon')
    const html = [...document.querySelectorAll('.supabricks-notebook .jp-RenderedHTMLCommon table.dataframe')][0]
    const img = q('.supabricks-notebook .jp-RenderedImage img')
    const tokens = [...document.querySelectorAll('.supabricks-notebook .jp-CodeCell .cm-line span')].map((el) => getComputedStyle(el).color)
    return {
      cells: document.querySelectorAll('.supabricks-notebook .jp-Cell').length,
      styleElements: [...document.querySelectorAll('style')].map((s) => (s.textContent ?? '').slice(0, 60)),
      sheets: { link: document.styleSheets.length, adopted: document.adoptedStyleSheets.length, adoptedRules: [...document.adoptedStyleSheets].map((s) => s.cssRules.length) },
      nonceMeta: document.querySelector('meta[name="supabricks-style-nonce"]')?.content?.length ?? 0,
      page: { bg: cs(document.body, 'background-color'), color: cs(document.body, 'color') },
      notebook: { bg: cs(nb, 'background-color'), color: cs(nb, 'color'), height: nb?.getBoundingClientRect().height },
      editor: editor && { font: cs(q('.supabricks-notebook .cm-content'), 'font-family').slice(0, 30), size: cs(q('.supabricks-notebook .cm-content'), 'font-size'), whiteSpace: cs(q('.supabricks-notebook .cm-content'), 'white-space'), bg: cs(q('.supabricks-notebook .jp-CodeCell .jp-InputArea-editor'), 'background-color'), border: cs(q('.supabricks-notebook .jp-CodeCell .jp-InputArea-editor'), 'border-top-color'), cursor: cs(q('.supabricks-notebook .cm-content'), 'caret-color') },
      tokenColours: [...new Set(tokens)].slice(0, 8),
      markdown: md && { h1: cs(md.querySelector('h1'), 'font-size'), h1Weight: cs(md.querySelector('h1'), 'font-weight'), list: cs(md.querySelector('ul'), 'list-style-type'), listPad: cs(md.querySelector('ul'), 'padding-left'), tableBorder: cs(md.querySelector('td'), 'border-top-width'), tablePad: cs(md.querySelector('td'), 'padding-left'), link: cs(md.querySelector('a'), 'color'), quoteBorder: cs(md.querySelector('blockquote'), 'border-left-width'), code: cs(md.querySelector('pre code'), 'font-family')?.slice(0, 24) },
      htmlOutput: html && { rows: html.querySelectorAll('tbody tr').length, pad: cs(html.querySelector('td'), 'padding-left'), align: cs(html.querySelector('td'), 'text-align'), styledParagraphColor: cs(html.parentElement.querySelector('p'), 'color'), hasStyleAttr: !!html.parentElement.querySelector('[style]'), remoteImgSrc: html.parentElement.querySelector('img')?.getAttribute('src') ?? null },
      scriptRan: window.__notebookScriptRan === true,
      image: img && { w: img.naturalWidth, display: cs(img, 'display') },
      error: { bg: cs(q('.supabricks-notebook .jp-OutputArea-output[data-mime-type="application/vnd.jupyter.stderr"]'), 'background-color'), ansi: [...new Set([...document.querySelectorAll('.supabricks-notebook .jp-RenderedText pre span')].map((el) => getComputedStyle(el).color))].slice(0, 5) },
      prompt: { text: q('.supabricks-notebook .jp-InputPrompt')?.textContent, color: cs(q('.supabricks-notebook .jp-InputPrompt'), 'color'), font: cs(q('.supabricks-notebook .jp-InputPrompt'), 'font-family')?.slice(0, 24) },
      styledInNotebook: document.querySelectorAll('.supabricks-notebook [style]').length,
    }
  })
  check(where, 'six cells render', seen.cells === 6, { cells: seen.cells })
  check(where, 'no <style> element is created', seen.styleElements.length === 0, { styleElements: seen.styleElements, adopted: seen.sheets.adopted, adoptedRules: seen.sheets.adoptedRules, nonceMeta: seen.nonceMeta })
  check(where, 'notebook takes the page theme', seen.notebook.bg === seen.page.bg && seen.notebook.color === seen.page.color, { page: seen.page, notebook: seen.notebook })
  check(where, 'code editor uses the console code font and keeps whitespace', /JetBrains/.test(seen.editor?.font ?? '') && /pre|break-spaces/.test(seen.editor?.whiteSpace ?? ''), seen.editor)
  check(where, 'syntax highlighting applies more than one colour', seen.tokenColours.length >= 3, { colours: seen.tokenColours })
  check(where, 'markdown is rendered with its own typography', parseFloat(seen.markdown?.h1) > 16 && seen.markdown?.list === 'disc' && parseFloat(seen.markdown?.tablePad) > 0, seen.markdown)
  check(where, 'HTML output: table shown, script not run, style attribute and remote image removed', seen.htmlOutput?.rows === 3 && !seen.scriptRan && !seen.htmlOutput.hasStyleAttr && !seen.htmlOutput.remoteImgSrc, seen.htmlOutput)
  check(where, 'image output renders', seen.image?.w === 12, seen.image)
  check(where, 'error output keeps its ANSI colours', seen.error.ansi.length >= 2, seen.error)

  // Edit, run (replayed kernel messages), add a cell.
  const last = page.locator('.supabricks-notebook .jp-CodeCell').last().locator('.cm-content')
  await last.click(); await page.keyboard.press('End'); await page.keyboard.type('  # edited')
  const edited = await page.evaluate(() => { const cells = window.__notebook.model.toJSON().cells; return cells[cells.length - 1].source })
  check(where, 'typing in a cell reaches the notebook model', String(edited).includes('# edited'), { source: String(edited).slice(-30) })
  await page.getByRole('button', { name: 'Run cell' }).click(); await page.waitForTimeout(900)
  const ran = await page.evaluate(() => { const cell = [...document.querySelectorAll('.supabricks-notebook .jp-CodeCell')].pop(); return { state: cell.dataset.executionState, outputs: cell.querySelectorAll('.jp-OutputArea-output').length, text: cell.querySelector('.jp-OutputArea')?.textContent.trim().slice(0, 40), prompt: cell.querySelector('.jp-InputPrompt')?.textContent } })
  check(where, 'a run shows outputs and the execution state (kernel messages replayed)', ran.state === 'succeeded' && ran.outputs >= 2, ran)
  await page.getByRole('button', { name: 'Code', exact: false }).first().click(); await page.waitForTimeout(400)
  const added = await page.evaluate(() => document.querySelectorAll('.supabricks-notebook .jp-Cell').length)
  check(where, 'adding a cell works', added === 7, { cells: added })
  await page.locator('[data-spike-notebook] [role=combobox]').click(); await page.waitForTimeout(400)
  const select = await page.evaluate(() => { const l = document.querySelector('[role=listbox]'); if (!l) return null; const r = l.getBoundingClientRect(); const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { open: true, onTop: l.contains(top) } })
  check(where, 'a shell overlay opens above the notebook', select?.open && select?.onTop, select)
  await page.screenshot({ path: join(outDir, `${where}-after-run.png`) })
  await page.keyboard.press('Escape')

  // Does the notebook's stylesheet change the rest of the console once it is loaded?
  await page.evaluate(() => { location.hash = '#/overview' }); await page.waitForTimeout(900)
  const after = await page.evaluate(fingerprint)
  const changed = []
  for (let i = 0; i < Math.min(before.length, after.length); i++) {
    if (before[i].tag !== after[i].tag) continue
    before[i].v.forEach((value, p) => { if (value !== after[i].v[p]) changed.push({ tag: before[i].tag, cls: before[i].cls, prop: PROPS[p], before: value, after: after[i].v[p] }) })
  }
  const byProp = {}
  for (const c of changed) (byProp[`${c.prop}: ${c.before} -> ${c.after}`] ??= []).push(c.tag)
  const summary = Object.entries(byProp).map(([k, tags]) => ({ change: k, elements: tags.length, tags: [...new Set(tags)].slice(0, 6) })).sort((a, b) => b.elements - a.elements)
  check(where, 'the notebook stylesheet does not change the rest of the console', changed.length === 0, { elementsCompared: Math.min(before.length, after.length), changes: changed.length, top: summary.slice(0, 6) })
  await page.screenshot({ path: join(outDir, `${where}-overview-after.png`) })

  check(where, 'no content security violation', violations.length === 0, { violations: violations.length, sample: violations.slice(0, 3) })
  check(where, 'no console error', errors.length === 0, { errors: errors.slice(0, 3) })
  check(where, 'no request leaves the origin', external.length === 0, { external: external.slice(0, 3) })
  await context.close()
  return { where, seen, ran, leak: summary, violations, errors, sheetsBefore }
}

const results = []
for (const dark of [false, true]) {
  const first = launch(), origin = new URL(first).origin
  results.push(await run(`local ${dark ? 'dark' : 'light'}`, first, (r) => `${origin}/#${r}`, dark))
}
if (GOVERNED) for (const dark of [false, true]) results.push(await run(`governed ${dark ? 'dark' : 'light'}`, `${GOVERNED}/auth/v1/console`, (r) => `${GOVERNED}/auth/v1/console#${r}`, dark))
await browser.close()
writeFileSync(join(outDir, 'notebook-report.json'), JSON.stringify({ checks, results }, null, 1))
const failed = checks.filter((c) => !c.pass)
console.log(`\n${checks.length - failed.length} of ${checks.length} checks passed`)
process.exit(failed.length ? 1 : 0)
