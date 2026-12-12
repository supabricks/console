# Platform API reference for the console rebuild

What the backend exposes to the browser, verified by reading the code.

| | |
|---|---|
| Platform checkout | `platform/` at `d0e4a0b7` (branch `fix/macho-alignment-check`), which is `origin/main` `e5b4310d` (2026-10-13) plus one build commit |
| Console pinned by the platform | submodule `platform/console` at `8a909b4f` (`platform/.gitmodules:1-3`) |
| Date read | 2026-12-10 |
| Paths | Relative to `platform/` unless they start with `console-prototype/`. `local/` is short for `crates/local/src/` |

Three facts change how `backing.ts` should be read:

1. **`backing.ts` was written against a commit that is not in this checkout.** `35fa945` is on unmerged branches (`fix/eq230-batch-attribution`, `feat/pg247*`, `feat/pg248*`, `feat/pg253-extensions`); `git merge-base --is-ancestor 35fa945 HEAD` is false. Flags it cites (`--storage-profile`, `--resource-profile`) exist there and not here.
2. **A REST API, `/api/v1`, landed after `backing.ts` was written** (PRs #317 to #357, 2026-10-12/13). It has 97 routes across 13 domains, served by the same console server. It makes most `api` entries, and several `new` ones, reachable from the browser. Neither `platform/console/src` nor `console-prototype/src` calls it yet.
3. **The plan is to retire `POST /api/workspace`** once the console has moved to `/api/v1` (`docs/plans/platform-api-implementation.md:83-86`). The OpenAPI document was derived from this prototype (`api/openapi.yaml:10-13`).

## Console server

### Launch

| Mode | Command | What happens | Source |
|---|---|---|---|
| Local | `supabricks console [--no-open] [--project PATH] [--data-dir PATH]` | Finds `supabricks.toml` in the current directory or a parent; with none, uses a private launcher project `<data>/console-home` where only project commands work. Runs `supabricks up`, asks the daemon for `ConsoleOpen`, prints JSON with `url`, and opens the browser unless `--no-open` | `local/cli.rs:481-513`, `local/console/mod.rs:77-87`, `:309-368` |
| Local, server process | `supabricks console-serve --config FILE` (internal) | One child per project worktree, started by the daemon. Binds `127.0.0.1:0` (a random loopback port), HTTP/1.1, no TLS | `local/cli.rs:473-480`, `local/console/mod.rs:207-229`, `local/console/server.rs:521` |
| Governed | `supabricks console --governed --provider NAME --redirect URL [--ingress PRIVATE_JSON]` | A different server (`identity/transport.rs`), OIDC sign-in, served under `/auth/v1/`. See [Governed API](#governed-api) | `local/cli.rs:482-498` |

Launch result: `{state:"ready", url:"http://127.0.0.1:PORT/#launch=<64 hex>", project_id, worktree, api_version:1, launch_expires_in_seconds:60, browser_open_requested}` (`local/console/mod.rs:293-297`, `:358`).

### Static assets

| Rule | Value | Source |
|---|---|---|
| Location | Installed release: `<install root>/share/console`, and an installed daemon refuses any other path. Source build: `platform/console/dist` | `local/console/assets.rs:27-32`, `local/console/mod.rs:168-177` |
| Manifest | `console.json` must exist: `{"api_version": 1, "files": {"<relative path>": "<sha256 hex>"}}`, no other keys | `local/console/assets.rs:17-22`, `:43-46` |
| Manifest check | `api_version == 1`; `files` contains `index.html`; the key set equals the set of files on disk exactly (minus `console.json`); every hash matches. Any failure stops the console from starting | `local/console/assets.rs:47-64` |
| Allowed file types | `.html`, `.js`, `.css`, `.svg`, `.woff2` only. Any other extension (`.png`, `.ico`, `.map`, `.json`, `.txt`, `.woff`, `.ttf`, `.wasm`) fails the whole load with "unsupported console asset type" | `local/console/assets.rs:66-73` |
| Size and shape | At most 256 files, depth 4, 5 MiB a file, 20 MiB in total; no symlinks | `local/console/assets.rs:15`, `:88-113` |
| Routing | `GET /` serves `index.html`. Any other path is an exact lookup in the manifest; a miss is `404` JSON. **There is no fallback to `index.html`**, so client-side routes that change the path fail on reload | `local/console/server.rs:223-247` |
| Query strings | Refused with `403` on every path outside `/api/v1` | `local/console/server.rs:198-203` |
| Caching | Every response is `Cache-Control: no-store` and `Connection: close` | `local/console/server.rs:54-65` |
| `index.html` rewrite | The first literal `<head>` is replaced by `<head><meta name="supabricks-style-nonce" content="NONCE">`. The file must contain `<head>` with no attributes | `local/console/server.rs:234-240` |

### Routes

All routes are on the local console server. "Session" means the session cookie; "CSRF" means the header named in the row.

| Method | Path | Auth | Body limit | Handler |
|---|---|---|---|---|
| GET | `/`, `/<asset path>` | None. Host header must match | n/a | `local/console/server.rs:223-247` |
| POST | `/api/session` | Launch token in body `{token, lifetime_seconds?}`; `X-Supabricks-Console: 1`; exact `Origin` | 4 KiB | `local/console/server.rs:261-359` |
| GET | `/api/session` | Session. Returns `{api_version, csrf, project_id}` | n/a | `local/console/server.rs:494-499` |
| POST | `/api/logout` | Session, `X-Supabricks-CSRF` | n/a | `local/console/server.rs:467-493` |
| GET | `/api/overview` | Session | n/a | `local/console/server.rs:500-508`, `local/daemon.rs:917-944` |
| POST | `/api/workspace` | Session, `X-Supabricks-CSRF`, `Content-Type: application/json` | 60,000 bytes | `local/console/server.rs:398-466`, `local/daemon.rs:1117-1337` |
| POST | `/api/upload/{source}` | Session, `X-Supabricks-CSRF`, `Content-Type: application/octet-stream` | The size declared in `ingest.begin` | `local/console/server.rs:374-397`, `:145-182` |
| POST | `/api/notebooks/contents` | Session, `X-Supabricks-CSRF`, JSON | 8 MiB + 4 KiB | `local/console/server/notebooks.rs:111-135` |
| POST | `/api/notebooks/ticket` | Session, `X-Supabricks-CSRF`, JSON `{id, generation}` | 4 KiB | `local/console/server/notebooks.rs:136-192` |
| GET | `/api/notebooks/{context}/{generation}/kernel` | Session | n/a | `local/console/server/notebooks.rs:193-240` |
| GET, WebSocket | `/api/notebooks/{context}/{generation}/channels` | Session, exact `Origin`, `Sec-WebSocket-Protocol: v1.kernel.websocket.jupyter.org, sb.auth.<ticket>` | 2 MiB a frame | `local/console/server/notebooks.rs:242-406` |
| any | `/api/v1/...` (97 routes) | Session; for anything but GET or HEAD also exact `Origin` and `X-CSRF-Token` | 60,000 bytes; streamed for the one upload route | `local/console/server/rest.rs:55-175`, `local/rest/mod.rs:250-684` |

Checks made on every request, in order (`local/console/server.rs:189-260`):

| Check | Failure |
|---|---|
| One `Host` header equal to `127.0.0.1:PORT`; no query string outside `/api/v1`; no absolute-URI request line | `403` |
| `Origin`, if sent, equals `http://127.0.0.1:PORT`; `Sec-Fetch-Site` is `same-origin` or `none` (`same-site` only for a top-level navigation to `/`) | `403` |
| Legacy `/api/*` except the WebSocket: `X-Supabricks-Console: 1` | `409` "Console API version mismatch" |
| Legacy POST: `Origin` present and exact | `403` |
| Legacy, after `/api/session` POST: session cookie | `401` "Console session expired; run supabricks console to reconnect" |
| Legacy POST: `X-Supabricks-CSRF` equals the session's token | `403` "Invalid CSRF token" |

Response shapes. Legacy success: `{"api_version":1,"value":...}` (overview and session return their fields at the top level). Legacy failure: `{"api_version":1,"error":{"message":...}}`; for `/api/workspace` the error is the daemon diagnostic `{code, message, hint, retryable, ...}` and the status is `400` (`invalid_input`), `404` (`not_found`), `409` (`conflict`) or `503` (anything else) (`local/console/server.rs:449-465`). `/api/v1` failure: `application/problem+json` with a stable `code` (`local/rest/problem.rs`).

### Limits and timeouts of the server

| Limit | Value | Source |
|---|---|---|
| Request deadline | `/api/upload/*` and `PUT /api/v1/.../content`: 610 s. `/api/workspace`: 125 s. Other `/api/v1`: 50 s. Everything else: 8 s. Timeout answer is `408` | `local/console/server.rs:570-580` |
| Daemon deadline behind `/api/workspace` | `project` and `environment.collect`: 120 s. `notebook`, `environment`, `analytics`: 6 s. All others: 2 s | `local/console/server.rs:417-434` |
| `/api/v1` wait for a read that runs SQL | 45 s, then `503` | `local/console/server/rest.rs:15`, `:158-173` |
| Connections | 16 at once; an extra connection is dropped without an answer. 615 s a connection | `local/console/server.rs:538`, `:563`, `:586` |
| Headers | 32 headers, 16 KiB buffer, 3 s to read them | `local/console/server.rs:584-585` |
| Upload stall | 10 s without a frame fails the upload; the source is disposed | `local/console/server.rs:158-160`, `:387-394` |
| Upload forwarding chunk | 24,576 bytes | `local/console/server.rs:164` |
| Sessions per console process | 32 (`429` beyond) | `local/console/server.rs:316-321` |
| Open project consoles per installation | 4 | `local/console/mod.rs:188-192` |
| Notebook channels (WebSockets) | 4 at once (`429` beyond) | `local/console/server.rs:531`, `local/console/server/notebooks.rs:283-286` |
| Notebook channel tickets | 64 unused; each lasts 30 s and is single use | `local/console/server/notebooks.rs:170-191` |
| Health | The server asks the daemon every 2 s and exits when it no longer owns the project; a busy daemon is tolerated for 120 s | `local/console/server.rs:539-556`, `local/console/server/health.rs:10` |

### Session model

| Step | Behaviour | Source |
|---|---|---|
| Launch link | `#launch=<64 hex>`; a ticket file valid for 60 s, single use; at most 32 unused links | `local/console/mod.rs:259-292` |
| Exchange | `POST /api/session {token}`. The ticket file is deleted; a session ID and CSRF token (64 hex each) are created. Optional `lifetime_seconds` 10 to 28,800; default 28,800 (8 hours) | `local/console/server.rs:261-345` |
| Cookie | `sb_<instance>=<id>; HttpOnly; SameSite=Strict; Path=/; Max-Age=<lifetime>`. No `Secure` (loopback HTTP) | `local/console/server.rs:350-357`, `:526` |
| CSRF | Returned as `csrf` by `POST` and `GET /api/session`. Sent as `X-Supabricks-CSRF` to legacy routes and as `X-CSRF-Token` to `/api/v1`. The two header names differ | `local/console/server.rs:366-370`, `local/console/server/rest.rs:64-74` |
| Renewal | Opening a new launch link in a browser that already has a session keeps the same session and CSRF token and resets the expiry | `local/console/server.rs:322-345` |
| Storage | In memory in the console process. A daemon restart changes the generation and every request then fails with `409` or `503` | `local/console/server.rs:49`, `local/daemon.rs:1099-1103` |
| Logout | `POST /api/logout`: removes the session, closes its WebSockets, drops its notebook tickets, tells the daemon to revoke its kernels, and clears the cookie (`Max-Age=0`). Returns `{api_version, closed:true}` | `local/console/server.rs:467-493` |
| Ownership of work | SQL handles, analytical sessions and notebook contexts are scoped to `[project, worktree, console instance:session]`. Another browser session cannot see them | `local/daemon.rs:1131`, `local/console/analytics.rs:228-248` |

### Response headers and Content-Security-Policy

Every response is built by `response()` at `local/console/server.rs:54-65`:

```
Connection: close
Cache-Control: no-store
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Cross-Origin-Resource-Policy: same-origin
X-Frame-Options: DENY
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'
```

`index.html` alone replaces the policy (`local/console/server.rs:229-244`). This is the policy that governs the page:

```
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self' 'nonce-<64 hex>'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'
```

The nonce is 32 random bytes, new on every load of `index.html` (`local/console/mod.rs:54-58`). The page reads it from `<meta name="supabricks-style-nonce">`. The current console uses it in two places: a `<style>` element it creates for typestyle (`console-prototype/src/main.tsx:11-18`) and CodeMirror's `EditorView.cspNonce` (`console-prototype/src/notebooks/editor.ts:62-73`).

**The governed server sends a third policy and no nonce.** It serves `index.html` unchanged at `/auth/v1/console` and `/auth/v1/`, and every other asset by exact path, all with this header (`local/identity/transport.rs:624-632`):

```
Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self' https:; frame-ancestors 'none'; base-uri 'none'
```

It also sends `Cache-Control: no-store`, `Referrer-Policy: same-origin` and `X-Content-Type-Options: nosniff`. There is no `<meta name="supabricks-style-nonce">` in the governed page, so the same build must work with no nonce at all.

| Question | Local console | Governed console | Why |
|---|---|---|---|
| Static stylesheet from the build (Tailwind output) | Allowed | Allowed | `style-src 'self'` |
| `<style>` element injected at run time | Allowed only with the nonce (`element.nonce = ...` before insertion) | **Blocked. There is no nonce to use** | `'nonce-...'` locally; neither policy has `'unsafe-inline'` |
| `style="..."` attribute in HTML, `setAttribute("style", ...)`, or `innerHTML` with a style attribute | Blocked | Blocked | A nonce never applies to attributes; no `style-src-attr`, no `'unsafe-inline'` |
| `element.style.x = ...`, `style.setProperty(...)`, `style.cssText = ...` (the CSS object model) | Allowed | Allowed | CSP does not cover the object model. React applies the `style` prop this way in a client-rendered app, so `style={{...}}` from Radix and Recharts works. This is my reading of the CSP specification; the platform does not test it. Confirm each library in a browser under both policies |
| Inline `<script>`, `eval`, `new Function` | Blocked | Blocked | `script-src 'self'` |
| WebAssembly | Blocked | Blocked | No `'wasm-unsafe-eval'`; `.wasm` cannot be served |
| Web fonts | Self-hosted `.woff2` only | Same | `font-src 'self'`; no `data:` fonts, no remote fonts |
| Images | `.svg` files from the build, and `data:` URLs | Same | `img-src 'self' data:`; `.png`, `.jpg`, `.ico`, `.webp` cannot be served; no `blob:` |
| Workers | Same-origin `.js` file only; `blob:` and `data:` workers blocked | Same | No `worker-src`, so `script-src 'self'` applies |
| `fetch`, XHR, WebSocket | Same origin only | Same | `connect-src 'self'` |
| Frames, media, objects, web manifest | Blocked | Blocked | `default-src 'none'` |
| Form submission | Blocked (`form-action 'none'`) | Same origin and any `https:` target (the sign-in form posts to `/auth/v1/login`) | `form-action` |
| Being framed | Refused | Refused | `frame-ancestors 'none'` |

The console's own browser suites fail on any CSP violation written to the browser console (`platform/console/scripts/qualify.mjs:115-120`, `:345`), and the release gates reject a report with errors, so a violation is a release blocker and not a cosmetic warning.

Libraries in `console-prototype/prototype/package.json` that need attention under this policy:

| Library | What to check |
|---|---|
| Radix UI (`radix-ui`), `cmdk` | Scroll Area and Select insert a `<style>` element; Dialog and friends use `react-remove-scroll`, which inserts one too. Locally each needs the nonce (Radix `nonce` props, `get-nonce`'s `setNonce`). In the governed console they are blocked whatever is done, so those rules must come from the static stylesheet. Their `style` props are fine |
| `sonner`, `next-themes` | `sonner` inserts a `<style>` element at import; `next-themes` renders an inline `<script>`, which `script-src 'self'` blocks in both profiles. I have not run either under these policies |
| Recharts 3 | Uses `style` props and SVG attributes. Check its text measurement and tooltip in a browser |
| `@fontsource-variable/*` | Fine if Vite emits `.woff2` only. A `.woff` or `.ttf` fallback file in `dist/` stops the console from loading |
| Vite | `build.assetsInlineLimit` turns small files into `data:` URLs: fine for images, blocked for fonts. Source maps (`.map`) and any file in `public/` with another extension stop the console from loading |
| `react-router-dom` | Path routes have no server fallback. Query strings are refused. The fragment is free after the launch token is removed |

## Workspace command dispatch

### `GET /api/overview`

Built at `local/daemon.rs:917-944`. Fields: `api_version` (1), `project {id, name}`, `definition_id`, `deployment` (binding context), `worktree`, `data_dir`, `console_home`, `branches[] {id, name, parent_id, desired_state, revision, observed_revision, is_default, expired}`, `runtime {ready, engine_enabled, generation, postgres_major: 17, needs_attention}`, `capabilities`, `limits {active_branches: 32}`.

"Home" below means the launcher project `console-home`, where every workspace action except `project` is refused (`local/daemon.rs:1124-1130`).

| Capability | Value today | Meaning |
|---|---|---|
| `overview` | `true` | The client refuses to run without it (`console-prototype/src/api.ts:110-119`) |
| `workspace` | `false` at home, else `true` | Database and branch actions |
| `sql` | `false` at home, else `true` | SQL, catalog, preview, saved queries |
| `ingestion` | `false` at home, else `true` | `ingest` and `/api/upload` |
| `notebooks` | `false` at home, else `true` | Notebook files and kernels |
| `notebook_runtime` | `1` | Kernel lifecycle contract version |
| `notebook_environments` | `1` | Managed Python environment |
| `notebook_packages` | `1` | Add and remove packages |
| `notebook_environment_controls` | `1` | Environment controls in the notebook page |
| `notebook_environment_adoption` | `true` | A running kernel can adopt a prepared environment |
| `analytical_workspace` | `0` at home, else `1` | `analytics` actions |
| `catalog_workspace` | `0` at home, else `1` | `catalog_*` actions |
| `project_creation` | `1` | `project.create` |
| `project_packaging` | `0` at home, else `1` | Package export, import and apply |
| `sync_controls` | `1` | `analytics.managed_snapshots` |
| `managed_snapshot_scheduling` | `false` at home, else `true` | Snapshot mode with a schedule |
| `incremental_triggered` | `true` only when not home, the engine runs, and `capture_worker.py` and `incremental_worker.py` are installed | Triggered mode |
| `continuous_sync` | Same condition as above | Continuous mode |
| `sync_event_triggers` | `false` | Not built |

### `POST /api/workspace` actions

The body is one `Command` (`local/console/workspace.rs:42-146`), tagged by `action`, with unknown fields refused (`400` "Invalid workspace command"). `Target` is `{branch: <branch id>, revision: <number>}`; a stale revision is a `409` (`local/console/workspace.rs:24-41`). None of these actions is available in the governed profile; that profile has its own command set.

| `action` | Fields | Dispatch | Capability |
|---|---|---|---|
| `create_database` | `name`, `key` | `local/daemon.rs:1310-1315`, `local/console/workspace.rs:150` | `workspace` |
| `create_branch` | `name`, `target` (parent), `key`. Always from the parent's head (`point: Default`) | `local/console/workspace.rs:151-159` | `workspace` |
| `set_state` | `target`, `desired` (`running` or `suspended`), `key` | `local/console/workspace.rs:160-172` | `workspace` |
| `delete_branch` | `target`, `key`. Never forced | `local/console/workspace.rs:173-181` | `workspace` |
| `operation` | `id`. Returns `{id, branch_id, revision, status, next_step, steps, error}` | `local/console/workspace.rs:182`, `:540-543` | `workspace` |
| `connect` | `target`. Returns application credentials | `local/daemon.rs:1297-1303` | `workspace` |
| `query` | `id`, `target`, `sql`, `read_only`, `max_rows`, `timeout_ms`. Returns a handle; poll `query_status` | `local/daemon.rs:1258-1274`, `:1317-1336` | `sql` |
| `query_status`, `cancel_query` | `id` | `local/daemon.rs:1295-1296`, `local/console/workspace.rs:314-326` | `sql` |
| `catalog` | `id`, `target`. Tables and columns from `information_schema.columns`, at most 1,000 rows | `local/daemon.rs:1275`, `local/query.rs:40-42` | `sql` |
| `preview` | `id`, `target`, `schema`, `table`. Runs `SELECT * ... LIMIT 200` | `local/daemon.rs:1276-1294` | `sql` |
| `saved_list`, `saved_get`, `saved_put`, `saved_delete` | `id`; `saved_put`: `expected_revision`, `target`, `title`, `sql`; `saved_delete`: `expected_revision` | `local/daemon.rs:1304-1309`, `local/console/workspace.rs:459-537` | `sql` |
| `ingest` | `command` (below) | `local/daemon.rs:1249-1257`, `local/console/ingestion.rs:159` | `ingestion` |
| `notebook` | `command` (below) | `local/daemon.rs:1201-1214`, `local/notebooks/mod.rs:141` | `notebooks`, `notebook_runtime` |
| `notebook_files` | `command`: `list`, `get {path}`, `save {path, document, expected_revision}`, `rename {path, destination, expected_revision}`. Same handler as `/api/notebooks/contents`, but under the 60 KB body limit | `local/daemon.rs:1239-1248`, `local/notebooks/files.rs:213-229` | `notebooks` |
| `notebook_refresh` | `target`, `key`. Starts an analytical refresh for a notebook | `local/daemon.rs:1175-1190` | `notebooks` |
| `notebook_refresh_status`, `notebook_cancel_refresh` | `id` | `local/daemon.rs:1191-1200` | `notebooks` |
| `environment` | `command` (below) | `local/daemon.rs:1229-1238`, `local/environments/mod.rs:360` | `notebook_environments`, `notebook_packages`, `notebook_environment_controls` |
| `analytics` | `command` (below) | `local/daemon.rs:1159-1174`, `local/console/analytics.rs:137` | `analytical_workspace`; sync flags for `managed_snapshots` |
| `catalog_metadata` | `command` (below) | `local/daemon.rs:1224-1228`, `:1351-1369` | `catalog_workspace` |
| `catalog_publication` | `command` (below) | `local/daemon.rs:1219-1223`, `local/catalog/publication.rs:351` | `catalog_workspace` |
| `catalog_datasets` | `command` (below) | `local/daemon.rs:1215-1218`, `local/catalog/datasets.rs:149` | `catalog_workspace` |
| `project` | `source` (`{kind:"current"}`, `{kind:"imported", id}`, `{kind:"created", id}`), `command` (below) | `local/daemon.rs:1133-1158`, `local/console/projects.rs:229` | `project_creation`, `project_packaging` |

Nested commands. Each is tagged by `action` unless noted.

| Parent | Variants and fields | Enum |
|---|---|---|
| `ingest` | `begin {name, bytes}`, `chunk {source, offset, hex}`, `inspect {source, mapping}`, `sources`, `source {source}`, `dispose {source}`, `load {load, key, preview}`, `list`, `status {id}`, `cancel {id}`, `retry {id}` | `local/console/ingestion.rs:20-57` |
| `notebook` | `create {key, target, catalog?, epoch?, limits?, environment?}`, `list`, `status {id, generation}`, `start`, `interrupt`, `restart`, `shutdown` (each `{id, generation, key}`), `adopt_environment {id, generation, key, environment}` | `local/notebooks/contract.rs:44-88` |
| `environment` | `inspect`, `initialize {key, template?}`, `prepare {key, expected}`, `manage {key, expected, change, offline?}`, `find {key}`, `declaration {path}`, `status {id}`, `cancel {id}`, `collect` | `local/environments/mod.rs:56-89` |
| `environment.manage.change` | Tagged by `kind`: `add {requirement}`, `remove {package}`, `lock`, `sync`, `adopt {path, expected}`, `export_bundle {path}`, `import_bundle {path}` | `local/environments/mod.rs:90-100` |
| `analytics` | `managed_snapshots {command}`, `snapshot {target}`, `refresh {target, key}`, `refresh_status {id}`, `cancel_refresh {id}`, `open {target, key, catalog?, epoch?}`, `list`, `status {id}`, `close {id}`, `cancel {id}`, `sql {id, sql, max_rows, timeout_ms}` | `local/console/analytics.rs:20-62` |
| `analytics.managed_snapshots.command` | Tagged by `kind`: `inspect {branch}`, `list`, `get {id}`, `runs {id, limit?}`, `run {id}`, `create {branch, key, config}`, `update {id, expected_revision, key, config}`, `pause`, `resume`, `delete`, `run_now` (each `{id, expected_revision, key}`), `cancel {id, key}`, `review_resync {id}`, `resync {id, expected_revision, review_hash, key}` | `local/sync.rs:179-242` |
| sync `config` | `mode` (`snapshot`, `triggered`, `continuous`), `strategy` (`full`, `incremental`), `schedule {interval_seconds, timezone:"UTC", missed_run:"coalesce"}` or null, `continuous {freshness_ms, batch_interval_ms}`, `limits {max_bytes, timeout_ms}` | `local/sync.rs:10-41`, `local/store/exports.rs:15-38` |
| `catalog_metadata` | `capabilities`, `health`, `namespace`, `ensure_namespace`, `list {branch, after?, limit?}`, `describe {id}`, `resolve {id, expected_version}`, `validate_source {id, expected_version}`, `poll {id}` | `local/catalog/metadata/mod.rs:16-42` |
| `catalog_publication` | `preview {epoch_id}`, `publish {epoch_id, key, expected_preview, expected_source_revision, expected_binding_revision}`, `status {id}`, `resolve {branch}`, `resume {id}`, `unpublish {id, key, expected_binding_revision}` | `local/catalog/publication.rs:27-52` |
| `catalog_datasets` | `list`, `owned {after?}`, `discover {after?}`, `references {target}`, `describe {target}`, `updates {logical}` | `local/catalog/datasets.rs:51-70` |
| `project` | `list`, `create {id, name, attempt}`, `view {target}`, `export {target}`, `begin {bytes}`, `chunk {id, offset, hex}`, `verify {id, target}`, `dispose {id}`, `unpack {id, destination, target}`, `download {id, offset}`, `bind {key, target, name?}`, `attach {deployment}`, `apply {command}`, `reopen {environment}` | `local/console/projects.rs:23-85` |
| `project.apply.command` | `dataset_draft {logical, requirement, expected_manifest_sha256}`, `plan {options}`, `apply {plan, key}`, `status {id}`, `find {key}`, `cancel {id}`, `installed`, `asset {logical}`, `draft {logical, path}` | `local/project_apply.rs:30-61` |

Things the workspace endpoint cannot do, although the typed action exists (`local/api.rs:30-262`): create a branch at a time or log position, rename a branch, set the default branch, set a branch expiry, force a delete, list analytical version history, pin or collect versions, open a session on a chosen version without the catalog (`local/console/analytics.rs:190-196`), and export a saved query. All but the last are offered by `/api/v1`.

### The other JSON surface: `/api/v1`

Routed on the daemon from a table generated out of `api/openapi.yaml` and `api/status.yaml` (`local/rest/routes.rs:109-207`, dispatcher `local/rest/mod.rs:250-684`). All 13 domains are `complete` in `api/status.yaml:15-28`, each with a test suite that runs against a real server (`api/tests/`, `.github/workflows/api.yml`). No capability flag in the overview advertises it; `GET /api/v1/server/version` returns `{version, api_version:"v1", profile, schema_version}` (`local/rest/mod.rs:286-291`). Handler citations below are in `local/rest/`.

| Convention | Rule | Source |
|---|---|---|
| IDs | `<prefix>_<32 hex>`: `prj`, `db`, `br`, `op`, `bkp`, `stmt`, `qry`, `src`, `imp`, `sync`, `run`, `ver`, `pin`, `rfr`, `ses`. A database's ID is its first branch's ID. Tables, roles and extensions are addressed by name | `shared.rs:6-27` |
| Paging | `limit` 1 to 200 (default 50), opaque `cursor`; reply `{items, next_cursor}` | `shared.rs:77-98`, `:175` |
| Concurrency | `ETag: "<revision>"`; `If-Match` is required where marked (`428` if absent, `412` if stale) | `shared.rs:33-61` |
| Idempotency | `Idempotency-Key`, 8 to 128 printable characters, required where marked; kept 7 days; the same key with a different request is `409` | `shared.rs:141-166` |
| Bodies | A JSON object; unknown fields are `400` | `shared.rs:102-117` |
| Errors | `{type, title, status, code, detail}`. Codes include `invalid_request`, `unauthorized`, `not_permitted`, `unavailable_in_profile`, `not_found`, `conflict`, `name_taken`, `delete_blocked`, `capacity_exhausted`, `idempotency_key_reused`, `not_cancellable`, `pipeline_exists`, `revision_mismatch`, `precondition_required`, `result_too_large`, `unavailable` | `problem.rs:55-63` |
| Long work | `202` with an `Operation`; poll `GET /projects/{p}/operations/{op}` (`Retry-After: 1`) | `operations.rs:207-209` |
| Engines | Reads of tables, roles, extensions, connections and every statement answer `503 unavailable` unless PostgreSQL is running | `tables.rs:100-108`, `sql.rs:185-192` |

`P` is `/projects/{project}`, `D` is `P/databases/{database}`, `B` is `D/branches/{branch}`. "Gov" marks what a governed caller may also use (`routes.rs:322-422`); everything else is local only and answers `403 unavailable_in_profile` there. IK means `Idempotency-Key`; IM means `If-Match` required.

| Domain | Routes | Request fields and notes | Handler |
|---|---|---|---|
| Projects | `GET`, `POST /projects`; `GET`, `PATCH`, `DELETE P`; `GET P/deletion-impact` | Create: `name`, `description` (500 characters), IK. Patch: `name`, `description`. Delete: `?confirm=<name>`, IK, IM. Gov: all but delete | `projects.rs:39-299` |
| Operations | `GET P/operations`, `GET P/operations/{op}`, `POST .../cancel` | Filters `state`, `kind`, `target`, `idempotency_key`; newest first. Kinds: project apply and delete, database and branch lifecycle, backups, analytical export. Imports, sync runs and statements are not in it. Gov: all | `operations.rs:233-348` |
| Databases | `GET`, `POST P/databases`; `GET`, `PATCH`, `DELETE D`; `POST D/suspend`, `D/resume` | Create and patch take `name` only. Reply has `state`, `postgres_version`, `branch_count`, `connections {open, limit}`. No size, compute or auto-suspend field. Gov: reads | `databases.rs:190-566` |
| Connection | `GET D/connection`; `POST D/credentials`; `POST D/credentials/reset` | `?branch=`; host, port, database, role; then `password` and `uri`; reset issues a new application password | `databases.rs:568-672` |
| Branches | `GET`, `POST D/branches`; `GET`, `PATCH`, `DELETE B`; `POST B/suspend`, `B/resume`, `B/default` | Create: `name`, `parent_id`, `from` (`{kind:"head"}`, `{kind:"time", timestamp}`, `{kind:"lsn", lsn}`), `expires_at`, IK. Patch: `name`, `expires_at` (null clears). Delete: IK, IM. Gov: reads | `branches.rs:109-427` |
| SQL | `POST P/statements`; `GET`, `POST .../cancel` | `branch_id`, `sql`, `read_only` (default true), `max_rows`, `timeout_ms`, IK. One statement; a finished statement is kept 10 minutes; no listing | `sql.rs:156-300` |
| Saved queries | `GET`, `POST P/saved-queries`; `GET`, `PATCH`, `DELETE .../{query}` | `title`, `sql`, `branch_id` | `sql.rs:375-502` |
| Tables | `GET B/tables`; `GET B/tables/{schema}/{table}`; `GET .../rows` | List: `kind` (table, partitioned table, view, materialized view, foreign table), `row_estimate`, `size_bytes`, `comment`. Detail adds `columns`, `primary_key`, `indexes`, `constraints`. Rows: `sort`, `order`, `filter` (up to 8 of `{column, op, value}`), `cursor`; values cut at 2,000 characters; `422` over 256 KiB. Read only | `tables.rs:298-673` |
| Roles | `GET`, `POST B/roles`; `GET`, `PATCH`, `DELETE B/roles/{role}`; `POST .../password`; `PUT .../privileges/{schema}` | Create: `name`, `access` (`none`, `read`, `read_write`, `owner`); returns the password once. Privileges: `usage`, `create`, `tables`. System roles are `managed` and refuse changes | `roles.rs:381-741` |
| Extensions | `GET B/extensions`; `PUT`, `DELETE B/extensions/{name}` | The list is the branch's own `pg_available_extensions`; optional `schema` on enable | `extensions.rs:101-235` |
| Backups | `GET`, `POST D/backups`; `GET`, `DELETE .../{backup}`; `POST .../restore`; `GET`, `PUT D/backup-schedule` | A backup is a held point on a branch, taken online. Create: `name`, `branch_id`, IK. Restore always creates a new branch: `name`, `expires_at`. Schedule: `{enabled, every_hours 1-168, keep 1-30}`. 100 a database. Gov: reads | `backups.rs:64-342` |
| Imports | `GET`, `POST P/import-sources`; `GET`, `DELETE .../{source}`; `PUT .../content`; `POST .../inspect`; `GET`, `POST P/imports`; `GET`, `POST .../cancel`, `.../retry` | Source: `name`, `size_bytes`, `format`, `delimiter`, `header`, `null_strings`. Upload the exact bytes once as `application/octet-stream`. Import: `source_id`, `branch_id`, `table`, `schema`, `columns`. New tables only | `imports.rs:306-763` |
| Sync | `GET`, `POST P/sync/pipelines`; `GET`, `PATCH`, `DELETE .../{pipeline}`; `POST .../pause`, `.../resume`, `.../resync`; `GET .../resync-review`; `GET`, `POST .../runs`; `GET P/sync/runs/{run}`, `POST .../cancel`; `GET P/sync/sources/{branch}` | `branch_id`, `mode`, `schedule {interval_seconds}`, `continuous {freshness_ms, batch_interval_ms}`, `limits {max_bytes, timeout_ms}`. Changes need IK and IM. `sources` reports whether a branch can be synced and in which modes | `sync.rs:376-772` |
| Analytics | `GET P/analytics/branches/{b}/versions`; `GET .../versions/{v}`; `POST .../versions/{v}/pins`; `PATCH`, `DELETE .../pins/{pin}`; `POST .../branches/{b}/collect`; `POST .../branches/{b}/refreshes`, `GET .../refreshes/{r}`, `POST .../cancel`; `GET`, `POST .../sessions`; `GET .../sessions/{s}`, `POST .../close`; `GET`, `POST .../sessions/{s}/query`; `GET .../capacity` | Versions carry `table_count`, `row_count`, `size_bytes`, and `readers {session_ids, pins}`. Pin: `ttl_seconds` 1 to 86,400. Collect: `keep` 1 to 100. Session: one of `branch_id` or `version_id`, `ttl_seconds` 10 to 3,600. Query: `sql`, `max_rows`, `max_bytes`, `timeout_ms`. Capacity: `{session_slots: 2, sessions_open}` | `analytics.rs:197-718` |

In the specification but not routed (`api/status.yaml:30-40`): project map (#321), recent items (#286), compute sizes (#244), branch reset (#256), restore window (#254), schema diff (#255), statement listing (#261), service list and restart (#318). Notebooks, environments, catalog, project packages and apply, and everything governed have no `/api/v1` routes; they exist only as workspace actions or control commands.

Differences from the workspace endpoint that matter to a client: a different CSRF header (`X-CSRF-Token`); resource IDs with prefixes, where the workspace uses bare UUIDs and `Target {branch, revision}`; statements run through `/api/v1` belong to the project and not to one browser session (`local/rest/sql.rs:84-86`), and an analytical session opened there is a plain `Action::AnalyticsOpen` with the requested lifetime (`local/rest/analytics.rs:593-602`), so the 120 s browser heartbeat of the workspace `analytics` action does not apply to it.

## Governed API

The governed console is a separate HTTP server in the same binary (`local/identity/transport.rs:533-828`), started by `supabricks console --governed`. It serves the same built assets, and the page switches to governed mode when its path starts with `/auth/v1/` (`console-prototype/src/main.tsx:25`). It has no `/api/session`, `/api/overview`, `/api/workspace`, upload, notebook or WebSocket route. Everything the page does goes through one endpoint, `POST /auth/v1/control`.

### Routes

| Method | Path | Auth and checks | Limit | Source |
|---|---|---|---|---|
| GET | `/auth/v1/`, `/auth/v1/console` | None. Serves `index.html` unchanged | No query string | `local/identity/transport.rs:624-634` |
| GET | `/<asset path>` | None. Exact manifest path | No query string | `local/identity/transport.rs:624-634` |
| GET | `/auth/v1/context` | Session and CSRF cookies | n/a | `local/identity/transport.rs:605-623` |
| POST | `/auth/v1/login` | `Origin`; form field `csrf` equals the pending-login cookie. Redirects to the identity provider | 4 KiB | `local/identity/transport.rs:754-817` |
| GET | `/auth/v1/callback` | Query limited to `state`, `code`, `session_state`, `iss`. Sets cookies, redirects to `/auth/v1/console` | 16 KiB query | `local/identity/transport.rs:650-683` |
| POST | `/auth/v1/logout` | `Origin`; form field `csrf` | 4 KiB | `local/identity/transport.rs:754-817` |
| POST | `/auth/v1/control` | Exact `Origin`, `Content-Type: application/json`, session cookie, `X-CSRF-Token` | 49,152 bytes | `local/identity/transport.rs:716-753` |
| any | `/api/v1/...` | `Authorization: Bearer <service token>` only. No cookie. Meant for service accounts, not the page | 60,000 bytes | `local/identity/transport.rs:279-386`, `:594-602` |

| Topic | Behaviour | Source |
|---|---|---|
| Context reply, signed in | `{authenticated:true, context:{api_version, realm_id, actor_id, effective_principal_id, channel, scopes, expires_ms}, csrf, transport:"tls" or "loopback_http"}` | `local/identity/transport.rs:612` |
| Context reply, signed out or provider unreachable | `200 {authenticated:false, csrf}`. The two cases look the same. Each call issues a new login binding, so the sign-in form must use the latest `csrf` | `local/identity/transport.rs:613-621` |
| Cookies | `sb_login_*`, `sb_identity_*`, `sb_csrf_*` with a suffix that changes on every server start; `Path=/auth/v1; HttpOnly; SameSite=Lax`, plus `Secure` under TLS. Session and CSRF last 3,600 s; a pending login 300 s | `local/identity/transport.rs:553-562` |
| Session length | At most one hour: the least of the ID token expiry, the access token lifetime and 3,600 s. No refresh token. A server restart signs everyone out | `local/identity/oidc.rs:250-260` |
| Control errors | `401 {"error":"Session expired or revoked. Sign in again."}` or `403` with one fixed sentence. A stale policy revision, a reused key, a busy server, bad input and a real denial cannot be told apart | `local/identity/transport.rs:744-751` |
| Capacity | 4 HTTP workers; 4 daemon identity jobs ("identity workers are busy") | `local/identity/transport.rs:585`, `local/daemon.rs:675` |
| TLS | Optional `--ingress PRIVATE_JSON`; without it the server is loopback HTTP | `local/identity/transport.rs:540-551`, `local/identity/ingress.rs` |

### Commands on `POST /auth/v1/control`

The body is one `authorization::Command` (`local/authorization/mod.rs:61-137`), tagged by `action`; the handler is `authorized_inner` (`local/store/authorization.rs:404-550`). Mutations carry `expected_policy` (the policy revision) and a `key` of 1 to 128 bytes. "IA" is the installation administrator, the one principal set by `bootstrap`.

| `action` | Fields | Needs |
|---|---|---|
| `projects` | none | Signed in. Lists only projects where the caller holds a role |
| `project`, `policy`, `sources` | `deployment` | Viewer |
| `source` | `deployment`, `revision` | Viewer |
| `set_role` | `deployment`, `subject {kind: "principal" or "group", id}`, `role` (`viewer`, `editor`, `administrator` or `null`), `expected_policy`, `key` | Project administrator |
| `save_source` | `deployment`, `asset`, `kind` (`sql` or `notebook`), `contents`, `expected_head`, `expected_policy`, `key` | Editor |
| `admit_execution` | `deployment`, `source_revision`, `effective_principal` or `null`, `expected_policy`, `key` | Viewer with the `execute` grant; `act_as` to run as a service |
| `executions`, `execution`, `stop_execution` | `deployment`, then `id`, then `expected_policy`, `key` | Viewer; own runs unless `stop_any` |
| `runtime` | `deployment`, `command`: `start {id, datasets}` or `poll {id}` | The admitting actor |
| `data` | `deployment`, `command`: `sql`, `import`, `clone`, `export`, `export_data`, `publish`, `find`, `status` (`local/governed/mod.rs:34-75`) | Viewer plus the data grant for the branch |
| `catalog` | `command`: `list {search}` or `describe {publication, table, publication_revision}` (`local/catalog/governance.rs:42-51`) | A mapped catalog principal |
| `api` | `call {method, path, query?, idempotency_key?, if_match?, body?}`: one `/api/v1` request (`local/store/authorization.rs:420-425`) | The role of that operation; only 17 operations are offered to governed callers (see the `/api/v1` table) |
| `unavailable` | `deployment`, `operation` | Always denied (`local/authorization/inventory.rs:6-33`) |
| `workspace` | `command` (next table) | Varies |

`workspace` commands (`local/console/governed.rs:5-58`, handled in `local/store/governed_console.rs:41-130`, `:239-370`):

| `command.action` | Fields | Needs |
|---|---|---|
| `context` | none. Returns `{identity, label, realm_administrator, authorization:"governed"}` | Signed in |
| `directory` | none. People, groups and memberships | IA |
| `create_project` | `name`, `key` | IA |
| `branches` | `deployment`. Also returns sync capability flags | Viewer |
| `snapshot` | `deployment`, `export` | Viewer and owner of the export |
| `sync` | `deployment`, `request {command, expected_policy, service_principal}`; `command` is the sync command tagged by `kind` | `read_sync`; changes need `manage_sync` and `read` |
| `policy` | `command`: `set_data_grant`, `set_role`, `set_grant`, `policy {deployment}`, `audit {deployment, after}` (`local/authorization/mod.rs:198-232`) | IA |
| `catalog` | `command`: `status`, `map_principal`, `resolve_principal`, `plan {changes}`, `apply {plan, key}` (`local/catalog/governance.rs:14-30`) | IA |
| `namespace` | `deployment`, `ensure` | Project administrator |
| `publication` | `deployment`, `command` (same six variants as the local `catalog_publication`) | Project administrator with `share` on the branch |
| `group`, `service` | `label` | IA |
| `membership` | `group`, `principal`, `present` | IA |
| `disable` | `principal`, `disabled` | IA |
| `revoke` | `principal` | IA |
| `audit` | `after` | IA |

### Roles and grants

| Layer | Values | Set by |
|---|---|---|
| Installation administrator | One principal | CLI `bootstrap`, once (`local/store/identity.rs:150-173`) |
| Project role | `viewer` (1), `editor` (2), `administrator` (3); the highest across the person and their groups. Fixed in code (`local/authorization/mod.rs:11-25`) | `set_role` |
| Data grant, per branch | Nine capabilities: `read`, `write`, `ddl`, `copy_source`, `receive`, `share`, `manage_sync`, `execute_sync`, `read_sync` (`local/governed/mod.rs:6-16`) | `set_data_grant` |
| Run grant | `execute`, `stop_any`, `act_as` (bound to one service principal and one source revision) (`local/authorization/mod.rs:47-60`) | `set_grant` |
| Catalog grant, per table | `USE CATALOG`, `USE SCHEMA`, `SELECT` (`local/store/catalog_governance.rs:233-235`) | Catalog `plan`, then `apply` |

A role implies no data, run or catalog right. Subjects are `principal:<id>` or `group:<id>`. The policy read returns subject keys without labels.

### Administrative operations: browser or command line

CLI forms: **A** is `supabricks identity admin --request-file F [--output NEW]`, **P** is `identity policy-admin --request-file F`, **G** is `identity catalog-admin --request-file F` (`local/cli.rs:367-423`). In the browser column, `W{...}` is `{"action":"workspace","command":{...}}`.

| Operation | From the browser today | CLI | Notes |
|---|---|---|---|
| List people, groups, memberships | Yes, IA: `W{action:"directory"}` | A `status` | One unpaged reply: `principals[{id, kind, label, disabled}]`, `groups`, `memberships`. A person appears at first sign-in |
| Disable or enable a person | Yes, IA: `W{action:"disable", principal, disabled}` | A | Ends that person's sessions |
| Create a group | Yes, IA: `W{action:"group", label}` | A | No rename or delete |
| Add or remove a member | Yes, IA: `W{action:"membership", group, principal, present}` | A | |
| Create a service account | Yes, IA: `W{action:"service", label}` | A | |
| Issue a service token | **No** | A `issue_service` with `--output` | 1 to 3,600 s (`local/store/identity.rs:250-270`) |
| Revoke a principal's sessions and tokens | Yes, IA: `W{action:"revoke", principal}` | A | All sessions of one principal; no single-token revoke |
| Configure the identity provider | **No** | A `configure` | No read-back command |
| Sign everyone out | **No** | A `rotate_sessions` | |
| Bootstrap the installation administrator | **No** | A `bootstrap` | Once |
| Set a project role | Yes: `{action:"set_role", ...}` (project administrator) or `W{action:"policy", command:{action:"set_role", ...}}` (IA) | P | |
| Set a data grant | Yes, IA: `W{action:"policy", command:{action:"set_data_grant", deployment, branch, subject, capability, present, expected_policy, key}}` | P | |
| Set a run grant | Yes, IA: `W{action:"policy", command:{action:"set_grant", deployment, subject, grant, effective_principal, source_revision, present, expected_policy, key}}` | P | |
| Read the policy | Yes: `{action:"policy", deployment}` (viewer) | P | `{policy_revision, roles, grants, data_grants}` |
| Project audit | Yes, IA: `W{action:"policy", command:{action:"audit", deployment, after}}` | P | 200 a page; no time on an entry (`local/store/authorization.rs:299-303`) |
| Installation security audit | Yes, IA: `W{action:"audit", after}` | A `audit_export` | A JSON page of up to 200 events or 24 KiB with `at_ms` and a `sha256`. There is no file export (`local/store/security.rs:70-101`) |
| Installation identity audit | **No** | A `audit` | 200 a page |
| Acknowledge audit, restore status and reconcile | **No** | A | |
| Catalog governance status | Yes, IA: `W{action:"catalog", command:{action:"status"}}` | G | |
| Catalog plan and apply | Yes, IA: `W{action:"catalog", command:{action:"plan", changes}}`, then `{action:"apply", plan, key}` | G | At most 128 changes; one plan applies at a time |
| Map a person to the catalog | Yes, IA: `W{action:"catalog", command:{action:"map_principal", principal}}` | G | At most 64 catalog principals |

The current console already calls every "Yes" row except the project audit: see `console-prototype/src/governed.tsx:1095-1507`. The `api` rows in `backing.ts` for these are therefore out of date.

Other facts a governed page must respect: no direct PostgreSQL connection (always denied); saved sources at most 32,768 bytes with notebook outputs removed by the server (`local/store/authorization.rs:406-416`); governed SQL returns at most 200 rows or 32 KiB and fails instead of truncating (`local/governed/postgres.rs:329-336`); two isolated executions at once with a 30 s lease kept alive only by `runtime.poll`; all governed work stops when the security audit holds 10,000 unacknowledged events, until an operator acknowledges them from the command line (`local/store/security.rs:36-49`).

## CLI-only capabilities relevant to the new console

Every `backing.ts` entry with status `api`, checked against this checkout. "Browser" is what the server will accept from a browser session today; no client code calls any `/api/v1` route yet. Of the 23 entries, 17 are reachable in full or in part and 6 are not (DB-10b, HM-04, PJ-05 in the local profile, PJ-06, AC-05, AN-03b). Two (SY-02d, AN-03b) name a flag that does not exist here.

| ID | Feature | Command line or internal function | Reachable from the browser today? | What it would take |
|---|---|---|---|---|
| DB-10a | Point-in-time restore to a new branch | `branch create NAME --from PARENT --at-time T` or `--at-lsn L` (`local/cli.rs:1639-1660`) → `Action::CreateBranch {point}` (`local/api.rs:608-625`) | **Yes, `/api/v1`**: `POST D/branches` with `from: {kind:"time", timestamp}` or `{kind:"lsn", lsn}` (`local/rest/branches.rs:109-131`, `:179-245`). Not through `create_branch`, which always uses the head (`local/console/workspace.rs:157`) | Client code only. Local profile only |
| DB-10b | Backup bundles | `backup create`, `verify`, `restore PATH` (`local/cli.rs:514-536`, `local/recovery.rs`) | **No.** This is a bundle of the whole installation that stops the runtime and writes to a server path. The `/api/v1` backups are a different thing: online, per database (`local/rest/backups.rs:64-342`) | Probably nothing: use the `/api/v1` backups for the page, and leave the bundle on the command line |
| DB-11a | Rename and set default branch | `branch rename`, `branch default` (`local/cli.rs:1662-1666`, `local/api.rs:599-603`, `:668-673`) | **Yes, `/api/v1`**: `PATCH B {name}` (`local/rest/branches.rs:246-306`), `POST B/default` (`:400-427`); a database is renamed with `PATCH D {name}` (`local/rest/databases.rs:274`) | Client code only |
| BR-02b | Create a branch at a time or log position, with expiry | As DB-10a, plus `branch ttl NAME --expires-at-ms` (`local/cli.rs:1693-1706`, `local/api.rs:674-686`) | **Yes, `/api/v1`**: `POST D/branches` with `from` and `expires_at` (`local/rest/branches.rs:91-108`) | Client code only |
| BR-04b | Rename, set default, set expiry | As DB-11a and BR-02b | **Yes, `/api/v1`**: `PATCH B {name, expires_at}`, `POST B/default`. No expiry on a first or default branch (`local/rest/branches.rs:276-285`) | Client code only |
| SY-02d | Storage profile and byte and time budgets | Budgets: `sync create` and `update` with `--max-bytes`, `--timeout-ms` (`local/cli.rs:2232-2233`). Capture budgets: `sync capture start --spool-bytes --wal-bytes` (`local/cli.rs:2309-2310`). **`--storage-profile` does not exist in this checkout** | **Budgets: yes, already.** `analytics.managed_snapshots` `create` and `update` take `config.limits {max_bytes, timeout_ms}` (`local/sync.rs:33-41`); the console passes them through unedited (`console-prototype/src/sync.tsx:247`). Also `PATCH P/sync/pipelines/{id} {limits}` (`local/rest/sync.rs:367-370`). **Capture budgets: no** (`Action::ManagedCapture`, `local/api.rs:340`, is not a workspace action or a route) | A form for the two budgets. Capture budgets need a new field or route. The storage profile needs the unmerged work (`origin/fix/eq03-storage-profile`) |
| AN-01b | Query a chosen older version | `analytics open --epoch ID` (`local/cli.rs:1169-1190`) | **Yes, `/api/v1`**: `POST P/analytics/sessions {version_id}` (`local/rest/analytics.rs:559-606`). The workspace `analytics.open` accepts `epoch` only together with `catalog: true` (`local/console/analytics.rs:190-196`) | Client code only |
| AN-02a | Version history per branch | `analytics epochs --branch NAME [--before N] [--limit N]` (`local/cli.rs:1227-1256`, `local/api.rs:517-534`) | **Yes, `/api/v1`**: `GET P/analytics/branches/{b}/versions`, `GET P/analytics/versions/{v}` (`local/rest/analytics.rs:197-274`). The workspace has only `analytics.snapshot` (latest) | Client code only |
| AN-02b | Pin a version and clean up old ones | `analytics pin`, `renew`, `unpin`, `gc --keep N` (`local/cli.rs:1232`, `:1259-1293`, `local/api.rs:536-548`) | **Yes, `/api/v1`**: `POST .../versions/{v}/pins`, `PATCH` and `DELETE .../pins/{pin}`, `POST .../branches/{b}/collect {keep}` (`local/rest/analytics.rs:275-405`) | Client code only |
| AN-03b | Compute profile per session | **None in this checkout.** `--resource-profile` is absent from the usage text (`local/cli.rs:76-79`); `Action::AnalyticsOpen` has no such field (`local/api.rs:110-118`); the route accepts only `branch_id`, `version_id`, `ttl_seconds` (`local/rest/analytics.rs:566`). It exists at `35fa945` (`api.rs:112`), which is not merged | **No** | Treat as `new`. Tracked by #355 (open) |
| UC-06 | Catalog service: health, restart, rotate key, external metastore | `catalog service status`, `restart`, `rotate-key`, `configure` (`local/cli.rs:576-624`) → `Request::CatalogService` (`local/daemon.rs:979-981`) | **Health only**: `catalog_metadata {action:"health"}` returns `{mode, state, ready}` (`local/catalog/metadata/mod.rs:18`, `local/console/catalog.rs:3-6`). Restart, rotate key and configure: **no**; `restartService` is deferred (#318) | A new route over `catalog::Command`. `configure` takes host file paths (token and CA files), so it does not fit a browser as it is |
| HM-04 | Health of each service | `status` (`local/runtime_cli.rs:46-49`) → `Request::Status` (`local/daemon.rs:976-978`); `doctor` (`local/cli.rs:626-645`) | **No.** The overview has only `runtime {ready, needs_attention}` (`local/daemon.rs:939-941`); catalog health as above | A new route projecting `Request::Status`. It carries raw error strings and needs the same redaction the console projections apply. `listServices` is in the specification as a draft |
| PJ-05 | Move table data as a separate file | `project data export`, `inspect`, `verify`, `import`, `status` (`local/cli.rs:245-255`, `:661-700`, `local/projects/data.rs`) | **Local: no** (`capabilities.logical_data.transport: "cli"`, `local/api.rs:296`). Governed: a small form exists as `data` commands `export_data` and `import`, capped near 30,000 bytes (`local/governed/mod.rs:34-56`, `local/governed/postgres.rs:529`) | A new action with chunked transfer, like `project` `begin`, `chunk`, `download` |
| PJ-06 | Fork a project; export a saved query into the folder | Fork: `project fork --destination DIR --name NAME` (`local/cli.rs:283-294`, `local/projects/package.rs:616`); command line only, there is no MCP tool for it. Export: `project export-query` (`local/cli.rs:868-900`) and MCP `saved_query_export` (`local/mcp.rs:138`) → `Action::SavedQueryExport` (`local/api.rs:380`, `local/console/workspace.rs:408-458`) | **No** | New project commands. `export_saved` already returns the SQL; writing into the folder needs a server-chosen path as `project.apply.draft` has. #329 (open) covers the export |
| AC-02 | People: list, disable and enable | `identity admin` with `status`, `disable` (`local/identity/mod.rs:96`, `:119`) | **Yes, governed**: `workspace` `directory`, `disable` (`local/console/governed.rs:15`, `:48-51`). The current console calls them (`console-prototype/src/governed.tsx:1247`, `:1299`) | Nothing. The note is out of date |
| AC-03 | Groups: create, add and remove members | `identity admin` with `group`, `membership` | **Yes, governed**: `workspace` `group`, `membership` (`local/console/governed.rs:37-47`); called at `governed.tsx:1320`, `:1348` | Nothing |
| AC-04 | Service accounts: create, issue a token, revoke | `identity admin` with `service`, `issue_service`, `revoke` | **Create and revoke: yes** (`workspace` `service`, `revoke`; `governed.tsx:1327`, `:1290`). **Issue a token: no**; it needs `--output` to a private file (`local/cli.rs:377-381`) | A command that returns a token once to an installation administrator |
| AC-05 | Identity provider settings, and sign everyone out | `identity admin` with `configure`, `rotate_sessions` (`local/identity/mod.rs:110`, `:142`) | **No**, and by design for the provider: "Provider configuration ... unavailable to signed-in requests" (`docs/architecture/uc097-governed-console.md:72-74`). There is also no command that reads the configuration back | New commands, and a decision to allow them from a browser |
| AC-07 | Data permissions per branch | `identity policy-admin` with `set_data_grant` (`local/authorization/mod.rs:199-207`) | **Yes, governed**: `workspace` `policy` `set_data_grant`; called at `governed.tsx:1168` | Nothing |
| AC-08 | Run permissions | `identity policy-admin` with `set_grant` (`local/authorization/mod.rs:215-224`) | **Yes, governed**: `workspace` `policy` `set_grant`; called at `governed.tsx:1209` | Nothing |
| AC-09 | Catalog grants per table, planned then applied | `identity catalog-admin` with `plan`, `apply` (`local/catalog/governance.rs:14-30`) | **Yes, governed**: `workspace` `catalog` `plan`, `apply`; called at `governed.tsx:1385-1474`. This is the same capability `backing.ts` marks `live` as UC-07 | Nothing |
| AC-10 | Audit log for the installation and each project, with export | `identity admin` with `audit`, `audit_export`; `identity policy-admin` with `audit` | **Security audit: yes** (`workspace` `audit {after}`, `governed.tsx:1507`). **Project audit: yes, uncalled** (`workspace` `policy` `audit {deployment, after}`). **Identity audit: no.** "Export" is a JSON page with a hash, not a file | A file export, if wanted; the identity audit needs a command |
| ST-01 | Server: version, verify installation, run diagnostics | `--version` (`local/cli.rs:225-231`), `installation verify` (`local/cli.rs:232-242`), `doctor` (`local/cli.rs:626-645`) | **Version: yes, `/api/v1`**: `GET /server/version` (`local/rest/mod.rs:286-291`), both profiles. **Verify and diagnostics: no** | New routes. `installation verify` reads every installed file and is slow; `doctor` is `Request::Status` plus a project check |

## Status check of "live" entries

All 40 are backed by something a browser can reach. Workspace actions are on `POST /api/workspace`.

| ID | Feature | Backed by | Source |
|---|---|---|---|
| DB-01 | Database list | `GET /api/overview`: `branches[]` with `parent_id: null` | `local/daemon.rs:931-935` |
| DB-02a | Provision database (name) | `create_database {name, key}` | `local/console/workspace.rs:83-86`, `:150` |
| DB-04a | Connection URI | `connect {target}` | `local/daemon.rs:1297-1303`, `:1029-1041` |
| DB-04b | psql, JDBC, .env and driver snippets | Console side, from `connect` | n/a |
| DB-06a | Suspend and resume compute | `set_state {desired}` | `local/console/workspace.rs:160-172` |
| DB-11b | Delete database | `delete_branch` on the root branch; the typed confirmation is console side | `local/console/workspace.rs:173-181` |
| BR-01 | Branch list | `GET /api/overview`: `branches[]` | `local/daemon.rs:931-935` |
| BR-02a | Create branch from current head | `create_branch {name, target, key}` | `local/console/workspace.rs:151-159` |
| BR-04a | Suspend, resume, delete | `set_state`, `delete_branch` | `local/console/workspace.rs:160-181` |
| TE-02a | Browse rows | `preview {schema, table}` | `local/daemon.rs:1276-1294` |
| SQ-01 | Run a statement, cancel, tabs | `query`, `query_status`, `cancel_query`. Tabs are console side | `local/daemon.rs:1258-1274`, `:1295-1296`, `:1317-1336` |
| SQ-04 | Saved queries | `saved_list`, `saved_get`, `saved_put`, `saved_delete` | `local/console/workspace.rs:459-537` |
| OE-01a | Tables and columns | `catalog {id, target}` | `local/daemon.rs:1275`, `local/query.rs:40-42` |
| SY-01 | Sync pipeline: create, list, show | `analytics.managed_snapshots` with `create`, `list`, `get` | `local/console/analytics.rs:147-152`, `local/api.rs:354-373`, `local/sync.rs:179-242` |
| SY-02a | Modes, schedule, freshness, batch | The `config` of `create` and `update` | `local/sync.rs:63-96` |
| SY-03a | Freshness, lag, positions, backlog | `get` and `list` return `capture_status` and `continuous_status` | `console-prototype/src/sync.tsx:42-70` (shape), `local/store/sync/continuous.rs` |
| SY-04 | Run history, run now, cancel | `runs`, `run_now`, `cancel` | `local/sync.rs:221-241` |
| SY-07 | Pause, resume, reviewed resync, delete | `pause`, `resume`, `review_resync`, `resync`, `delete` | `local/sync.rs:186-220` |
| SY-08 | Blocked and pressure states | Policy `state`, `error`, and pressure in `continuous_status` | `local/store/sync/continuous.rs:158-162` |
| AN-01 | Read-only Spark SQL over a version | `analytics.sql {id, sql, max_rows, timeout_ms}` | `local/console/analytics.rs:262-273` |
| AN-03a | Sessions: open, list, close, cancel | `analytics` with `open`, `list`, `status`, `close`, `cancel` | `local/console/analytics.rs:176-261` |
| NB-01 | Notebook files | `POST /api/notebooks/contents` with `list`, `get`, `save`, `rename`. New, copy and download are console side | `local/console/server/notebooks.rs:111-135`, `local/notebooks/files.rs:213-300` |
| NB-02 | Jupyter editing | `POST /api/notebooks/ticket`, then the WebSocket `/api/notebooks/{id}/{generation}/channels` | `local/console/server/notebooks.rs:136-406` |
| NB-03 | Kernel lifecycle | `notebook` with `create`, `list`, `status`, `start`, `restart`, `interrupt`, `shutdown`; `notebook_refresh` | `local/notebooks/mod.rs:141-320`, `local/daemon.rs:1175-1214` |
| NB-06 | Python environment | `environment` with `inspect`, `initialize`, `prepare`, `manage`, `find`, `status`, `cancel`; `notebook.adopt_environment` | `local/environments/mod.rs:56-100`, `:360` |
| UC-01 | Browse catalog tables | `catalog_metadata` with `list`, `describe` | `local/catalog/metadata/mod.rs:21-30`, `local/daemon.rs:1351-1369` |
| UC-03a | Publish a reviewed version | `catalog_publication` with `preview`, `publish` | `local/catalog/publication.rs:28-37`, `:351` |
| UC-04 | Publications: list, withdraw, resume, holders | `catalog_publication` with `status`, `resolve`, `resume`, `unpublish`; holders from `catalog_datasets.references` | `local/catalog/publication.rs:359-397`, `local/catalog/datasets.rs:157-170` |
| UC-05 | Shared datasets | `catalog_datasets` with `list`, `discover`, `describe`, `references`, `updates`; `project.apply` with `dataset_draft`, `plan` | `local/catalog/datasets.rs:149-200`, `local/project_apply.rs:31-39` |
| UC-07 | Table permissions by person or group | Governed only: control `workspace` `catalog` with `plan`, `apply` | `local/catalog/governance.rs:14-30`, `console-prototype/src/governed.tsx:1385-1474` |
| HM-01 | Projects: list, create, open | `project` with `list`, `create`, `reopen` | `local/console/projects.rs:240`, `:331`, `local/daemon.rs:1141-1150` |
| HM-05 | Project map | Console side, from the overview, `managed_snapshots.list` and `analytics.snapshot` | n/a |
| PJ-01 | Read the project definition | `project.view`: `inspection` | `local/console/projects.rs:363-408` |
| PJ-02 | Folder matches what is installed | `project.view`: `installed_source_sha256` against `inspection.source_sha256` | `local/console/projects.rs:406` |
| PJ-03 | Plan and apply | `project.apply` with `plan`, `apply`, `status`, `cancel`, `find` | `local/console/projects.rs:423-426`, `local/project_apply.rs:427` |
| PJ-04 | Package: preview, export, inspect, unpack | `project` with `export`, `download`, `begin`, `chunk`, `verify`, `unpack`, `dispose` | `local/console/projects.rs:243-330`, `:409-416` |
| AC-01 | Sign in with OpenID Connect | Governed: `/auth/v1/context`, `/auth/v1/login`, `/auth/v1/callback` | `local/identity/transport.rs:605-683`, `:754-817` |
| AC-06 | Project roles | Governed control `set_role` | `local/authorization/mod.rs:89-95`, `local/store/authorization.rs:500-506` |
| IM-01 | Import a file into a new table | `ingest` with `begin`, `inspect`, `load`; `POST /api/upload/{source}` | `local/console/ingestion.rs:169-310`, `local/console/server.rs:374-397` |
| IM-02 | Import history, cancel, retry | `ingest` with `list`, `status`, `cancel`, `retry` | `local/console/ingestion.rs:311-320` |

## Backend gaps ("new")

Issue states were read with `gh issue list -R supabricks/platform --state all` on 2026-12-10. Every title starts with "Console backend:", omitted here. "In the code" is about this checkout; a "yes" always means `/api/v1`, with no client code yet.

| ID | Feature | Issue: state, title | In the code at this checkout? |
|---|---|---|---|
| DB-02b | Provision with compute size, auto-suspend, version | #244 open, Compute sizing; #245 open, Configurable idle auto-suspend | No. Create takes `name` only (`local/rest/databases.rs:226-235`); unmerged branch `origin/feat/pg244-246-compute` |
| DB-03 | Storage used and connection count | #246 open, Report storage size and live connection counts | Partly: `connections {open, limit}` on databases and branches (`local/rest/databases.rs:21-24`). No storage size |
| DB-04c | Reset password | #250 **closed** 2026-10-13, Reset the password of an application role | **Yes**: `POST D/credentials/reset`, `POST B/roles/{role}/password` (`local/rest/databases.rs:643`, `local/rest/roles.rs:604`) |
| DB-04d | Pooled connections | #252 open, Pooled connections | No |
| DB-05 | API keys | #249 open, API keys for programmatic access | No |
| DB-06b | Scale compute | #244 open, Compute sizing | No |
| DB-06c | Auto-suspend timeout | #245 open, Configurable idle auto-suspend | No |
| DB-07 | Metrics, slow and active queries, locks | #247 open, Database metrics; #248 open, Query activity | No. Unmerged branches `feat/pg247a` to `c`, `feat/pg248a`, `b`, `api/ap07-metrics`, `api/ap07-activity`; #365 tracks merging them |
| DB-08 | Roles and privileges | #251 **closed** 2026-10-13, Role and privilege management | **Yes**: the roles routes (`local/rest/roles.rs:381-741`) |
| DB-09 | Extensions | #253 open, Extension catalogue | **Yes**, though the issue is open: list, enable, disable (`local/rest/extensions.rs:101-235`) |
| DB-10c | History retention window | #254 open, Expose and configure the history retention window | No; `getBranchRestoreWindow` is deferred |
| DB-10d | Restore in place, with restore history | #296 open, Backups: online, scheduled backups and point-in-time restore | Partly: a backup or a past time restores to a new branch only (`local/rest/backups.rs:215-297`). Nothing in place |
| DB-10e | Online backups: now, schedule, retention, destination, verification | #296 open, as above | Mostly: back up now, a schedule and a keep count per database, online (`local/rest/backups.rs:111`, `:302-342`). No destination, verification or size |
| DB-10g | Events on the restore timeline | #296 open, as above | No |
| BR-01b | Storage difference from parent | #246 open, Report storage size | No |
| BR-05 | Schema diff | #255 open, Schema diff between two branches | No; deferred |
| BR-06 | Reset branch from parent | #256 open, Reset a branch | No; deferred |
| TE-01 | Table list with row estimates and sizes | #257 open, Paged table reads | **Yes**, though the issue is open: `GET B/tables` (`local/rest/tables.rs:298-356`) |
| TE-02b | Paging, sorting, filtering | #257 open, as above | **Yes**: `GET .../rows` with `sort`, `order`, `filter`, `cursor` (`local/rest/tables.rs:452-494`, `:596-673`) |
| TE-02c | Inline edit, insert, delete rows | #258 open, Batched row edits | No; the tables routes are read only |
| TE-03 | Create and alter table | #259 open, Reviewed DDL contract | No |
| TE-04 | Indexes, constraints, triggers, policies, DDL | #260 open, Catalog introspection | Partly: table detail returns `indexes` and `constraints` (`local/rest/tables.rs:366-397`). No triggers, policies or DDL text |
| SQ-01b | Multiple statements, run selection | #261 open, SQL editor | No (`local/query.rs:99-101`) |
| SQ-03b | Query plan view | #261 open | No |
| SQ-05 | Query history | #261 open | No; `listStatements` is deferred; a statement is kept 10 minutes |
| OE-01b | Views, functions, sequences, types, indexes | #260 open, Catalog introspection | Partly: views, materialized views and foreign tables are listed with a `kind`; indexes on table detail. No functions, sequences or types |
| SY-01b | More than one incremental pipeline | #264 open | No (`local/store/capture.rs:132-135`) |
| SY-02b | Choose tables | #265 open | No |
| SY-02c | More column types | #266 open | No |
| SY-03b | Lag and throughput history | #267 open | No |
| SY-05 | Per-table row counts | #268 open | No |
| SY-09 | Analytics to PostgreSQL | #269 open | No |
| AN-02c | Version size and rows changed | #271 open | Partly: versions carry `table_count`, `row_count`, `size_bytes` (`local/rest/analytics.rs:156-172`). I did not check whether incremental versions fill them. No "rows changed" |
| AN-03c | What owns each session | #272 open | Partly: a session has `purpose` (`query` or `notebook`). No person or tab |
| AN-05 | Spark query history | #273 open | No; only a session's latest query |
| NB-01b | Folders, upload, duplicate, delete | #275 open | No |
| NB-02b | Richer outputs | #276 open | No |
| NB-05 | Variable inspector, kernel memory and CPU | #277 open | No |
| NB-07 | Autosave and checkpoints | #278 open | No |
| UC-02a | Table and column descriptions | #280 open | No |
| UC-02b | Lineage | #281 open | No |
| UC-03b | Publish a subset of tables | #282 open | No |
| UC-08 | Usage per table | #283 open | No |
| HM-01b | Rename, stop, delete a project | #287 **closed** 2026-10-12, Projects: rename, stop and delete | **Yes** for rename and delete: `PATCH P`, `DELETE P`, `GET P/deletion-impact` (`local/rest/projects.rs:192-299`). No stop. Delete is refused while sync or publications remain (#320, open) |
| HM-02 | Recent work | #286 open | No; deferred |
| HM-03 | One activity feed | #285 **closed** 2026-10-12, Project: one activity feed | Partly: `GET P/operations` covers project, database, branch, backup and analytical export work. Not imports, sync runs (#349), statements, environments or notebooks. No actor |
| PJ-02b | Which resources changed | #289 open | No |
| PJ-03b | History of applies | #290 open | No |
| PJ-07 | Edit the definition | #291 open | No |
| PJ-08 | Declare sync and branches | #292 open | No |
| PJ-09 | Deploy by target | #293 open | No |
| PJ-10 | Remove retained resources | #294 open | No |
| AC-02b | Email, last sign-in, invitations | #302 open | No |
| AC-03b | Delete or rename a group, sync groups | #303 open | No |
| AC-04b | Long-lived keys | #249 open | No |
| AC-05b | List sessions and end one | #304 open | No |
| AC-06b | Custom roles | #305 open | No |
| AC-07b | PostgreSQL under a person's identity | #306 open | No |
| AC-09b | Row filters and column masks | #307 open | No |
| AC-10b | Audit: time, search, filters | #308 open | Partly: the installation security audit has `at_ms`; the project audit has none. No filters |
| AC-11 | Explain one person's access | #309 open | No |
| JB-01 to JB-06 | Jobs, triggers, run history, lifecycle, parameters, run as a service account (six entries) | #297 open, Jobs: run notebooks and saved queries on a schedule | No |
| JB-07 | Tell people when a job fails | #298 open, Alerts and notifications | No |
| AL-01 to AL-04 | Alerts, rules, acknowledge and mute, destinations (four entries) | #298 open | No |
| AL-05 | Rules over a reading in time | #298, #247, #267, all open | No |
| SC-01 to SC-04 | Secret store, read by name, grants and audit, declared names (four entries) | #299 open, Secrets for notebooks, jobs and connections | No |
| UQ-01 | Per-project usage over time | #300 open, Usage and quotas; #246 open | No |
| UQ-02 | Session time by person and job | #300, #272, both open | No |
| UQ-03 | Limits per project | #300 open | No. `GET P/analytics/capacity` reports the two installation-wide slots |
| UQ-04 | Usage across projects | #300 open | No |
| IM-03 | Add rows to a table, or replace it | #311 open | No; an existing table fails the import |
| IM-04 | Import from a web address or object storage | #312 open | No |
| IM-05 | Import into analytical tables | #313 open | No |
| ST-02 | Project description | #314 **closed** 2026-10-12, Projects: a description field | **Yes**: `description`, 500 characters, on create and patch (`local/rest/projects.rs:126-232`) |
| FR-02 | Sample tables | #315 open | No |

### Corrections to `backing.ts`

| Entry | What is wrong at this checkout |
|---|---|
| DB-10a, DB-11a, BR-02b, BR-04b, AN-01b, AN-02a, AN-02b | Still no UI, but no longer command line only: `/api/v1` offers them |
| AC-02, AC-03, AC-07, AC-08, AC-09, and most of AC-04 and AC-10 | Marked `api` with "the console has no UI". The governed console has controls for them and the server accepts them from a browser. They are `live` in the governed profile |
| UC-07 and AC-09 | The same commands, one marked `live` and one `api` |
| SY-02d, AN-03b | `--storage-profile` and `--resource-profile` do not exist here. AN-03b is `new`; the budgets half of SY-02d is reachable today |
| DB-04c, DB-08, DB-09, TE-01, TE-02b, HM-01b, ST-02 | Marked `new`; implemented in `/api/v1`. DB-10e, HM-03, TE-04, OE-01b, DB-03 are partly implemented |
| SY-02c | The note lists the snapshot type set. Triggered and continuous pipelines accept fewer types: no boolean, date or timestamp (`python/analytics/capture/source.py:41`) |
| NB-02 | "Cell source up to 64 KiB" is the limit on one execution; a saved cell may be 512 KiB |
| NB-01b | The 22 KB governed cap is a check in the old page; the server limit is 32,768 bytes |
| AN-03a | Sessions last 10 to 3,600 s; 15 minutes is the value the workspace action fixes |
| PJ-06 | Fork is command line only; only the saved query export is also an MCP tool |
| AC-10 | There is no export file; `audit_export` returns a JSON page |

## Limits and constants the UI must display or respect

The backend's own summary is `capabilities()` (`local/api.rs:290-298`, CLI `supabricks capabilities`); it is not returned by `/api/overview`. Server and session limits are in [Console server](#console-server).

| Area | Limit | Value | Source |
|---|---|---|---|
| SQL | Statement | One statement, 1 to 32,768 bytes | `local/query.rs:28-38`, `:99-101` |
| SQL | Rows | 1 to 1,000 (default 200); exceeding fails, it does not truncate | `local/query.rs:31` |
| SQL | Result size | 256 KiB (262,144 bytes) for columns and rows together | `local/query.rs:18` |
| SQL | Deadline | 100 to 30,000 ms (default 10,000) | `local/query.rs:32` |
| SQL | Workers | 4, shared by the console, CLI and MCP: "all four SQL workers are busy" | `local/query.rs:17`, `local/daemon.rs:1322-1324` |
| SQL | Query handles | 32 kept; a finished handle lasts 600 s | `local/console/workspace.rs:243-246`, `:275-287` |
| SQL | Preview | `SELECT * LIMIT 200`, 10 s | `local/daemon.rs:1284-1293` |
| SQL | Catalog listing | 1,000 rows, one a column; overflow is an error | `local/query.rs:40-42` |
| SQL | Tabs | Not a backend limit. The 8 in `backing.ts` is a console choice | n/a |
| Saved queries | Count, title, file | 100 a project; title 1 to 120 bytes; file 64 KiB | `local/console/workspace.rs:393`, `:469`, `:495`, `:509` |
| Branches | Active branches | 32, including suspended ones | `local/api.rs:732-735`, `local/daemon.rs:943` |
| Branches | Names (branch, database, project) | Lowercase letters, digits and hyphens; at most 40 characters | `crates/core/src/validation.rs:8-31` |
| Branches | Expiry | Any future time, or none; not on the default branch | `local/store/journal.rs:163-190` |
| Branches | Point in time | A time not in the future and inside the parent's history, or an aligned log position | `local/store/branches.rs:14-28` |
| Connections | Gateway | 256 in total, 64 a branch; extra connections are dropped without a message | `local/connections/mod.rs:19-20` |
| Connections | Idle suspend | None (`automatic_idle_suspend: false`); a suspended branch wakes on connection | `local/api.rs:292` |
| Import | File | 1 byte to 100 MiB | `local/ingest/mod.rs:11`, `local/console/ingestion.rs:170-171` |
| Import | Staging | 512 MiB; each receiving file reserves 100 MiB | `local/ingest/mod.rs:12`, `local/store/ingest.rs:44-48` |
| Import | Free disk | 64 MiB beyond the file | `local/console/ingestion.rs:82-83` |
| Import | Upload | 2 open uploads; idle 30 s or 600 s in total; a source lasts 24 hours | `local/console/ingestion.rs:141-142`, `:174-177`, `local/ingest/mod.rs:13` |
| Import | Concurrency | One import at a time for the installation | `local/store/ingest.rs:203` |
| Import | Mapping | 1 to 256 columns; preview 100 rows or 256 KiB; identifiers 1 to 63 bytes | `local/ingest/mod.rs:107-155`, `:218-222` |
| Import | JSON | JSON array or document files: 10 MiB | `python/ingest/worker.py:27-29` |
| Import | Job list | The console action returns the last 20 | `local/console/ingestion.rs:311` |
| Analytics | Session slots | 2, shared by SQL sessions, notebook kernels and the CLI | `local/store/sessions.rs:119-122` |
| Analytics | Session length | 10 to 3,600 s; the workspace action fixes 900 s | `local/store/sessions.rs:115-116`, `local/console/analytics.rs:213` |
| Analytics | Browser heartbeat | A session not polled for 120 s is closed; 128 handles | `local/console/analytics.rs:129`, `:185-187` |
| Analytics | Query | 32 KiB of SQL, 1 to 1,000 rows, 256 KiB, 100 to 30,000 ms, one query at a time in a session | `local/sessions.rs:289-303` |
| Analytics | Version history page | 1 to 100 | `local/store/analytics.rs:302-303` |
| Analytics | Pin | 1 to 86,400 s; 1,024 pins for the installation | `local/store/analytics.rs:399-400`, `:524-525` |
| Analytics | Cleanup `keep` | 1 to 100 | `local/store/analytics.rs:467-468` |
| Analytics | Refresh budget | 16 MiB to 16 GiB (default 1 GiB); 10 to 1,800 s (default 300 s) | `local/store/exports.rs:19-37` |
| Notebooks | Document | 8 MiB; 512 cells; 512 KiB a cell | `local/notebooks/files.rs:17-19` |
| Notebooks | One execution | 65,536 bytes of code. This is the 64 KiB in `backing.ts`; it is a limit on a run, not on a cell | `python/notebooks/server.py:214` |
| Notebooks | Output | 1 MiB an execution; 2 MiB a WebSocket frame | `local/notebooks/contract.rs:10-11` |
| Notebooks | Files | `<project>/notebooks`, `.ipynb`, path at most 256 bytes; 4,096 entries | `local/notebooks/files.rs:21-40` |
| Notebooks | Kernel | Lifetime 10 to 900 s; idle 10 to 300 s; 6 s owner lease; 2 notebook servers | `local/notebooks/contract.rs:23-37`, `local/notebooks/mod.rs:126` |
| Environment | Requirement | 1 to 1,024 bytes; registry packages only | `local/environments/transaction.rs:53-60` |
| Environment | Work | One operation a project; 2 GiB free disk to start; bundle at most 512 MiB | `local/environments/mod.rs:296-301`, `local/environments/transaction.rs:113-116` |
| Sync | Schedule | 60 to 2,592,000 s (30 days), UTC, missed runs coalesced | `local/sync.rs:84-93` |
| Sync | Continuous | Freshness 1,000 to 300,000 ms; batch 200 to 60,000 ms and not above freshness | `local/sync.rs:68-80` |
| Sync | Budgets in `config.limits` | `max_bytes` 16 MiB to 16 GiB; `timeout_ms` 10,000 to 1,800,000 | `local/store/exports.rs:27-37` |
| Sync | Capture budgets | Spool 16 to 512 MiB; retained log 32 to 512 MiB; pressure at four fifths of either | `local/capture.rs:17-32`, `local/store/sync/continuous.rs:158-162` |
| Sync | Pipelines | One a branch; 128 in total; one capture for the installation | `local/store/sync.rs:285-295`, `local/store/capture.rs:132-135` |
| Sync | Run history | 1 to 100 a request (default 50) | `local/store/sync.rs:476-477` |
| Sync | Column types, snapshot | boolean, 16/32/64-bit integers, text, varchar, bounded numeric, date, timestamp, timestamptz | `python/analytics/export.py:46-57` |
| Sync | Column types, triggered and continuous | Integers, text, varchar, bounded numeric only; an integer primary key; 128 tables and 128 columns; `public` schema. Narrower than the `backing.ts` note for SY-02c | `python/analytics/capture/source.py:30-49` |
| Projects | Package | 1 byte to 300 MiB; 24,576-byte chunks; 4 transfers (2 a session) | `local/console/projects.rs:21-22`, `:199-207` |
| Projects | Count | 32 created in the console, 32 imported | `local/console/projects.rs:310-313`, `:453-454` |
| Projects | Plan | 48 KiB | `local/project_apply.rs:420-423` |
| Projects | Table data file | 16 tables, 64 columns, 100,000 rows, 32 MiB; command line only | `local/projects/data.rs:16-22` |
| Catalog | Metadata page | 1 to 100 (default 50) | `local/catalog/metadata/mod.rs:43-45`, `local/catalog/metadata/service.rs:103-106` |
| Catalog | Publication | 1 to 128 tables | `local/catalog/publication.rs:88-89` |
| Catalog | Shared datasets | 8 a project or session | `local/catalog/datasets.rs:28` |
| Governed | Session | At most one hour | `local/identity/oidc.rs:250-260` |
| Governed | Service token | 1 to 3,600 s | `local/store/identity.rs:255` |
| Governed | Audit page | 200 | `local/store/authorization.rs:301`, `local/store/security.rs:74` |
| Governed | Saved source | 32,768 bytes. The 22 KB in `backing.ts` is a check in the old page (`console-prototype/src/governed.tsx:585-586`), not a server limit | `local/store/authorization.rs:408` |

## How the platform consumes the console build

| Step | What must hold | Source |
|---|---|---|
| Pin | `console` is a git submodule; the gitlink is the version that ships. Not a branch, not an npm package | `.gitmodules:1-3`, `docs/architecture/console-source-split.md:29-32` |
| Build | `npm ci --prefix console && npm run build --prefix console`. The `build` script is `tsc --noEmit && vite build && node scripts/manifest.mjs` | `platform/console/package.json:11`, `Justfile:28-30` |
| Manifest | `scripts/manifest.mjs` hashes every file in `dist/` into `dist/console.json`, then writes `build/console-source.json` `{manifest_sha256, repository, commit, dirty, package_lock_sha256}` from `git rev-parse HEAD` and `git status` | `platform/console/scripts/manifest.mjs:9-47` |
| Assembly | `console` is a gitlink; the checkout equals the gitlink and is clean; `console-source.json` names the same commit, is not dirty, and its two hashes match the files; `dist/console.json` matches `dist/` exactly | `install/native/assemble.py:33-65` |
| Packaging | `console/dist` is copied to `<release>/share/console`; `package.json`, `package-lock.json` and `console-source.json` go to `provenance/` | `install/native/assemble.py:87`, `:160-162` |
| Licences | Every non-dev package in the lock file (and Vite) needs a licence or notice file in `node_modules/<pkg>`, or an entry in `console/licenses/index.json` with the same version and hash. A new dependency without one fails assembly | `install/native/assemble.py:165-189` |
| Install check | `supabricks installation verify` covers `share/console`; the release provenance must say console API version 1 | `local/installation.rs:197-205` |
| Evidence gate | The console browser report must have `status: passed`, no errors, at least 49 distinct check names of which 10 start `PK06 `, a browser version and network evidence | `install/native/release_evidence.py:36-42`, `:104-113` |

### Workflows that build or drive the console

| Workflow | Job | What it runs | Console script |
|---|---|---|---|
| `ci.yml` | `unit` | `npm ci` and `npm run build` for the console (`:67-68`) | `manifest.mjs` through `build` |
| `ci.yml` | `portable` | `e2e/native/console_health.py` with a synthetic `index.html` (`:28-31`) | none |
| `native-release.yml` | `assemble` | Build, then `assemble.py` (`:177-180`) | `manifest.mjs` |
| `native-release.yml` | `release-console` | Playwright Chromium; `qualify_console.py --harness console/scripts/qualify.mjs` against the installed archive (`:434-463`) | `qualify.mjs`, which imports `project-create`, `workspace`, `ingestion`, `formats`, `analytics`, `sync`, `projects` |
| `native-release.yml` | `release-notebooks` | `e2e/native/notebooks/qualify-product.mjs` (`:605-634`) | `qualify-notebooks.mjs`, `notebooks.mjs` |
| `native-release.yml` | `release-environment-console` | `qualify_console.py --harness console/scripts/qualify-environments.mjs` (`:703-712`) | `qualify-environments.mjs`, `environments.mjs` |
| `native-release.yml` | `release-governed` | `qualify_governed.py --console console` in a Playwright 1.63.0 image (`:907-919`) | `governed-qualify.mjs` |
| `native-release.yml` | `release-catalog` | Calls `catalog-release.yml` (`:874-878`) | `qualify-catalog.mjs` |
| `catalog-release.yml` | `catalog` | `qualify_catalog.py --console console` (`:53-78`) | `qualify-catalog.mjs` |
| `catalog-probe.yml` | `probe` | Build; `e2e/native/governed-console/qualify.py --sync`; `e2e/native/catalog/console.py` (`:56-60`, `:141-145`, `:191-214`) | `governed-sync.mjs`, `qualify-catalog.mjs` |
| `native-release.yml` | `environment-evidence` | `release_evidence.py --console "$(git rev-parse HEAD:console)"` (`:1034-1036`) | reads the reports |

`native-release.yml` and `catalog-probe.yml` run on any change to `console` or `console/**` (`native-release.yml:35-36`, `catalog-probe.yml:10-11`), so a bump of the gitlink runs the whole release qualification. `qualify-projects.mjs` and `governed-audit-test.mjs` are not run by the platform. `platform/crates/local/tests/console.rs` uses synthetic assets and does not depend on the real UI.

### What breaks if the console changes

| Change | Consequence | Source |
|---|---|---|
| Any UI label, role, heading or CSS class | The qualification scripts find elements by accessible name, visible text and class (`.query-status`, `.import-job`, `.project-card`, `.governed-result`, JupyterLab's `.jp-*`), never by test ID. Roughly 400 selectors across 14 scripts. They live in the console repository and must be rewritten in the same commit as the UI | `platform/console/scripts/*.mjs`, e.g. `workspace.mjs:16-73`, `qualify.mjs:124-161` |
| Check names in reports | Gates require exact names: 4 in the catalog suite, 14 in the governed suite, 10 with the prefix `PK06 `, and minimum counts (49 console, 16 environment, 13 notebook product, 11 catalog) | `install/native/catalog_evidence.py:17-22`, `install/native/governed_evidence.py:53-60`, `install/native/environment_evidence.py:9-16` |
| Script file names or arguments | Workflows call `console/scripts/qualify.mjs`, `qualify-environments.mjs`, `qualify-notebooks.mjs`, `qualify-catalog.mjs`, `governed-qualify.mjs`, `governed-sync.mjs` by path, with `--binary`, `--report`, `--screenshot`, `--root`, `--config` | rows above |
| `npm run build` not producing `dist/console.json` and `build/console-source.json` | CI and assembly fail | `install/native/assemble.py:42-65` |
| A file in `dist/` that is not `.html`, `.js`, `.css`, `.svg` or `.woff2`; more than 256 files or 20 MiB | The console does not start. Today's build is `index.html` plus 123 files under `assets/` | `local/console/assets.rs:66-73`, `:88-101` |
| A relative Vite `base` | Governed pages load at `/auth/v1/console` and fetch assets by exact root path; relative URLs would miss | `local/identity/transport.rs:624-626` |
| Browser storage, external requests | The suites assert that `localStorage` and `sessionStorage` are empty after launch, that the URL is exactly the origin, and that no request leaves loopback | `platform/console/scripts/qualify.mjs:105-130`, `:344` |
| Playwright version | The governed image is pinned to Playwright 1.63.0, matching the console's `@playwright/test` | `install/native/Dockerfile.governed:2`, `platform/console/package.json:34` |
| Dropping the launch, session, CSRF, ticket or nonce behaviour | These are named as the contract the console keeps | `docs/architecture/console-source-split.md:55-57`, `docs/architecture/c01-console.md:42-73` |
