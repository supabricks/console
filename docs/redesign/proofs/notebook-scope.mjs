// Which rules in the notebook's stylesheet can reach outside the notebook, and
// which of the console's base styles reach into it.
//
//   GOVERNED=http://127.0.0.1:<port> node notebook-scope.mjs <report.json>
import { chromium } from 'playwright-core'
import { writeFileSync } from 'node:fs'
const b = await chromium.launch({ channel: 'chrome', headless: true })
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } })
await p.goto(process.env.GOVERNED + '/auth/v1/console#/spike/notebook', { waitUntil: 'networkidle' })
await p.waitForSelector('.supabricks-notebook .jp-CodeCell .cm-content'); await p.waitForTimeout(800)
const out = await p.evaluate(() => {
  const sheet = [...document.styleSheets].find((s) => /SpikeNotebook/.test(s.href ?? ''))
  const scoped = /\.(jp-|lm-|cm-|supabricks-|CodeMirror|p-|ansi-|highlight|bp3-|bp5-|rjsf|form-group|jupyter|mermaid|ͼ)|\[data-jp|\[data-lm|#jp-/
  const loose = [], all = { rules: 0, layered: 0, keyframes: [], fontFaces: 0, rootVars: 0 }
  const walk = (rules, layer) => { for (const r of rules) {
    if (r instanceof CSSLayerBlockRule) { walk(r.cssRules, r.name || 'anon'); continue }
    if (r instanceof CSSMediaRule || r instanceof CSSSupportsRule) { walk(r.cssRules, layer); continue }
    if (r instanceof CSSKeyframesRule) { all.keyframes.push(r.name); continue }
    if (r instanceof CSSFontFaceRule) { all.fontFaces++; continue }
    if (!(r instanceof CSSStyleRule)) continue
    all.rules++; if (layer) all.layered++
    for (const sel of r.selectorText.split(/,(?![^(]*\))/).map((s) => s.trim())) {
      if (scoped.test(sel)) continue
      if (/^:root$/.test(sel)) { all.rootVars += [...r.style].filter((n) => n.startsWith('--')).length; const plain = [...r.style].filter((n) => !n.startsWith('--')); if (!plain.length) continue }
      let outside = 0; try { outside = [...document.querySelectorAll(sel)].filter((el) => !el.closest('.supabricks-notebook')).length } catch {}
      loose.push({ selector: sel, declares: [...r.style].filter((n) => !n.startsWith('--')).slice(0, 6), matchesOutside: outside })
    }
  } }
  walk(sheet.cssRules, null)
  // Console base layer reaching into the notebook: drop the base layer and diff computed styles.
  const props = ['font-family','font-size','font-weight','line-height','color','background-color','border-top-width','border-top-style','border-top-color','margin-top','margin-bottom','padding-top','padding-left','display','box-sizing','list-style-type','text-decoration-line','vertical-align','border-collapse','max-width','height','cursor','outline-style']
  const snap = () => [...document.querySelectorAll('.supabricks-notebook, .supabricks-notebook *')].map((el) => { const s = getComputedStyle(el); return [el.tagName.toLowerCase(), String(el.className?.baseVal ?? el.className).split(' ').filter((c) => /^(jp|lm|cm)-/.test(c)).slice(0, 2).join('.'), props.map((x) => s.getPropertyValue(x))] })
  const withBase = snap()
  const main = [...document.styleSheets].find((s) => /index-/.test(s.href ?? ''))
  const layers = []
  for (let i = main.cssRules.length - 1; i >= 0; i--) { const r = main.cssRules[i]; if (r instanceof CSSLayerBlockRule) { layers.push(r.name); if (r.name === 'base') main.deleteRule(i) } }
  const without = snap()
  const diff = {}
  withBase.forEach(([tag, cls, v], i) => v.forEach((value, k) => { if (value !== without[i][2][k]) { const key = `${props[k]}: ${without[i][2][k]} -> ${value}`; (diff[key] ??= new Set()).add(cls ? `${tag}.${cls}` : tag) } }))
  return { all, layers: layers.reverse(), elementsInNotebook: withBase.length, loose, baseReachesIn: Object.entries(diff).map(([change, els]) => ({ change, elements: [...els].slice(0, 5), kinds: els.size })).sort((x, y) => y.kinds - x.kinds) }
})
await b.close()
writeFileSync(process.argv[2], JSON.stringify(out, null, 1))
console.log(JSON.stringify(out.all), 'layers', out.layers.join(','), 'notebook elements', out.elementsInNotebook)
console.log('unscoped selectors:', out.loose.length, 'matching something outside the notebook:', out.loose.filter((l) => l.matchesOutside).length)
for (const l of out.loose.filter((l) => l.matchesOutside)) console.log('  OUT', l.matchesOutside, l.selector, '{', l.declares.join(', '), '}')
console.log('  not matching now:', out.loose.filter((l) => !l.matchesOutside).map((l) => l.selector).join(' | ').slice(0, 1800))
console.log('base layer changes inside the notebook:', out.baseReachesIn.length)
for (const d of out.baseReachesIn.slice(0, 30)) console.log('  IN', d.kinds, d.change.slice(0, 110), '::', d.elements.join(' ').slice(0, 110))
