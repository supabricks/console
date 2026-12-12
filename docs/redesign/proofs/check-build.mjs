#!/usr/bin/env node
// Checks a built console against the rules of the platform's console server
// (crates/local/src/console/assets.rs and server.rs), so a build the server
// would refuse fails here first. Optionally writes the manifest.
//
//   node scripts/check-build.mjs <dist> [--write-manifest] [--json]
//
// Exit status 1 when a rule is broken. A warning is printed when a limit is
// more than 80% used.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { extname, join, relative, sep } from 'node:path'

const [dist, ...flags] = process.argv.slice(2)
if (!dist || !existsSync(dist)) { console.error('usage: check-build.mjs <dist> [--write-manifest] [--json]'); process.exit(2) }
const LIMITS = { files: 256, fileBytes: 5 * 1024 * 1024, totalBytes: 20 * 1024 * 1024, depth: 4 }
const TYPES = ['.html', '.js', '.css', '.svg', '.woff2']
const MiB = (n) => (n / 1048576).toFixed(2) + ' MiB'

const files = []
const walk = (dir) => { for (const name of readdirSync(dir)) { const path = join(dir, name); statSync(path).isDirectory() ? walk(path) : files.push(path) } }
walk(dist)
const entries = files.map((path) => ({ path: relative(dist, path).split(sep).join('/'), bytes: statSync(path).size, data: readFileSync(path) })).filter((f) => f.path !== 'console.json')
const errors = [], warnings = []
const rule = (ok, message) => { if (!ok) errors.push(message) }
const room = (used, limit, what) => { if (used > limit * 0.8) warnings.push(`${what}: ${Math.round((used / limit) * 100)}% of the limit is used`) }

// The manifest is read from the same directory and counts as a file.
const count = entries.length + 1
const total = entries.reduce((n, f) => n + f.bytes, 0)
const largest = entries.reduce((a, b) => (b.bytes > a.bytes ? b : a))
rule(count <= LIMITS.files, `${count} files with the manifest; the server takes at most ${LIMITS.files}`)
rule(total <= LIMITS.totalBytes, `${MiB(total)} in total; the server takes at most ${MiB(LIMITS.totalBytes)}`)
room(count, LIMITS.files, 'file count'); room(total, LIMITS.totalBytes, 'total size'); room(largest.bytes, LIMITS.fileBytes, `largest file (${largest.path})`)
for (const f of entries) {
  rule(TYPES.includes(extname(f.path)), `${f.path}: the server serves only ${TYPES.join(' ')}`)
  rule(f.bytes <= LIMITS.fileBytes, `${f.path}: ${MiB(f.bytes)}; one file may be at most ${MiB(LIMITS.fileBytes)}`)
  rule(f.path.split('/').length <= LIMITS.depth, `${f.path}: deeper than ${LIMITS.depth} path components`)
}

// index.html: the local server puts the style nonce after a bare <head>, and
// the policy allows no inline script or style.
const index = entries.find((f) => f.path === 'index.html')
rule(!!index, 'index.html is missing')
if (index) {
  const html = index.data.toString('utf8')
  rule(html.split('<head>').length === 2, 'index.html must contain a bare <head> exactly once')
  rule(!/<script(?![^>]*\ssrc=)[^>]*>/i.test(html), 'index.html has an inline <script>; script-src is \'self\'')
  rule(!/<style[\s>]/i.test(html) && !/\sstyle=/i.test(html), 'index.html has inline styles; they are blocked in both profiles')
  for (const [, url] of html.matchAll(/\s(?:src|href)="([^"]*)"/g)) {
    rule(!/^(https?:)?\/\//.test(url), `index.html refers to another origin: ${url}`)
    rule(!url.includes('?'), `index.html refers to a URL with a query string, which the server refuses: ${url}`)
    if (url.startsWith('/')) rule(entries.some((f) => '/' + f.path === url), `index.html refers to a file that is not in the build: ${url}`)
  }
}
// Stylesheets: fonts must be files (font-src 'self'), and nothing may come from elsewhere.
for (const f of entries.filter((f) => f.path.endsWith('.css'))) {
  const css = f.data.toString('utf8')
  rule(!/url\(\s*["']?data:(font|application\/(x-)?font)/i.test(css), `${f.path}: a font is inlined as data:, which font-src 'self' refuses`)
  rule(!/url\(\s*["']?(https?:)?\/\//i.test(css) && !/@import\s+["'](https?:)?\/\//i.test(css), `${f.path}: refers to another origin`)
  rule(!/url\(\s*["']?[^)"']*\.(woff2|svg|css|js)\?/i.test(css), `${f.path}: refers to a file with a query string`)
}
// Scripts: a chunk address with a query string would be refused.
for (const f of entries.filter((f) => f.path.endsWith('.js'))) {
  const hit = /["'`]\.{0,2}\/[\w./-]+\.(js|css)\?[\w=&.-]+["'`]/.exec(f.data.toString('utf8'))
  rule(!hit, `${f.path}: refers to a chunk with a query string: ${hit?.[0]}`)
}

const manifest = { api_version: 1, files: Object.fromEntries(entries.map((f) => [f.path, createHash('sha256').update(f.data).digest('hex')]).sort(([a], [b]) => (a < b ? -1 : 1))) }
if (flags.includes('--write-manifest')) writeFileSync(join(dist, 'console.json'), JSON.stringify(manifest, null, 1))
else if (existsSync(join(dist, 'console.json'))) rule(JSON.stringify(JSON.parse(readFileSync(join(dist, 'console.json'), 'utf8'))) === JSON.stringify(manifest), 'console.json does not match the files in the build')
else warnings.push('console.json is missing; run with --write-manifest')

const byType = Object.fromEntries(TYPES.map((t) => [t, entries.filter((f) => f.path.endsWith(t)).length]))
const summary = { files: count, limitFiles: LIMITS.files, totalBytes: total, limitBytes: LIMITS.totalBytes, largest: { path: largest.path, bytes: largest.bytes }, byType, errors, warnings }
if (flags.includes('--json')) console.log(JSON.stringify(summary))
else {
  console.log(`${count} of ${LIMITS.files} files (${Object.entries(byType).map(([t, n]) => `${n} ${t}`).join(', ')}, and the manifest)`)
  console.log(`${MiB(total)} of ${MiB(LIMITS.totalBytes)}; largest ${largest.path} ${MiB(largest.bytes)} of ${MiB(LIMITS.fileBytes)}`)
  for (const w of warnings) console.log(`warning: ${w}`)
  for (const e of errors) console.log(`error: ${e}`)
  console.log(errors.length ? `refused: ${errors.length} rule(s) broken` : 'ok')
}
process.exit(errors.length ? 1 : 0)
