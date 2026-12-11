# Existing console: reference inventory

*This console was archived on 2026-12-11. Every path and line number below is
in the tag [`current-console-final`](https://github.com/supabricks/console/tree/current-console-final), not in the
repository's tree.*

Inventory of the production Supabricks Console as it exists in this checkout. Scope: `src/`, `scripts/`, `fixtures/`, `licenses/`, `.github/`, `package.json`, `vite.config.ts`, `index.html`, `tsconfig.json`. Out of scope: `prototype/`, `docs/redesign/`.

Conventions used below:

- File references are `file:line`. Paths without a directory are under `src/` (for example `workspace.tsx:399`); scripts are written `scripts/x.mjs:N`.
- **W** = `POST /api/workspace`. **NC** = `POST /api/notebooks/contents`. **GC** = `POST /auth/v1/control`.
- "Observed in tests" marks server behaviour that is asserted by a script, not implemented in this repo.
- Checked-out branch is `prototype/console-clickthrough`; `git diff main` and `git diff origin/main` over every in-scope path are empty, so the content described here equals `main`.

## Application structure

### Entry and app selection

| Step | What happens | Where |
|---|---|---|
| HTML shell | `<div id="root">`, one module script `/src/main.tsx`, `color-scheme: light`, title "Supabricks · Local console". No nonce meta element in the source file. | `index.html:6-11` |
| Launch token capture | At module load: `launch = new URLSearchParams(location.hash.slice(1)).get("launch")`, then `history.replaceState(null, "", location.pathname)`. Runs before any API call or render. | `main.tsx:22-24` |
| App selection | `governed = location.pathname.startsWith("/auth/v1/")`. No other switch (no env flag, no build variant). | `main.tsx:25` |
| Local auth kick-off | `authentication = governed ? Promise.resolve() : authenticate(launch)`; one module-scope promise. | `main.tsx:26` |
| Render | `governed ? <Suspense><GovernedConsole/></Suspense> : <App/>`. Governed console is a lazy chunk. | `main.tsx:27-29`, `main.tsx:601-609` |
| Notebook chunk | `lazy()` that first imports `typestyle/lib`, creates a nonce'd `<style>`, calls `setStylesTarget`, then imports `./notebook`. | `main.tsx:10-20` |

`main.tsx` is the entry for both apps. The same `index.html` is served at `/` (local; `scripts/qualify.mjs:127`) and `/auth/v1/console` (governed; `scripts/governed-qualify.mjs:60`).

### View switching (local app)

No router, no URL state. Views are React state in `App`.

| State | Values | Where |
|---|---|---|
| `view` | `overview` (default), `data`, `workspace`, `notebooks`, `packages` | `main.tsx:54` |
| `engine` | `postgresql` (default), `analytics`; only meaningful when `view === "workspace"` | `main.tsx:53`, `main.tsx:525-547` |
| `selection` | Selected branch id, shared by Overview, Workspace, Analytics, Data | `main.tsx:63` |
| `handoff`, `notebookPath` | Data view hands SQL to Analytics, or a saved notebook path to Notebooks | `main.tsx:51-52`, `main.tsx:554-563` |
| `notebooksOpened` | Notebook chunk mounts on first visit and then stays mounted | `main.tsx:55`, `main.tsx:587-595` |

Mount behaviour differs per view, and it matters for state retention and polling:

| Component | Mounted when | Hidden how | Where |
|---|---|---|---|
| Overview | always | `<div hidden>` | `main.tsx:263` |
| `Workspace` (PostgreSQL) | `authenticated && data && !console_home` | `hidden` attr via `visible` prop | `main.tsx:577-586`, `workspace.tsx:484` |
| `Analytics` | `capabilities.analytical_workspace === 1` | `visible` prop | `main.tsx:566-576`, `analytics.tsx:203` |
| `Projects` | `capabilities.project_packaging === 1` | `visible` prop | `main.tsx:520-524`, `projects.tsx:320` |
| `Notebook` | after first open | `visible` prop | `main.tsx:587-595`, `notebook.tsx:482` |
| `Data` | only while `view === "data"`; keyed by project id (unmounts on leave) | not hidden, unmounted | `main.tsx:548-565` |

Consequence: SQL tabs, the notebook buffer and package drafts survive view switches because their components never unmount. `scripts/projects.mjs:101-106` asserts an unsaved SQL draft survives a visit to Project packages. The "Overview" nav item is an `<a href="#main">` (`main.tsx:162-168`); every other nav item is a `<button>`.

### View switching (governed app)

| Aspect | Fact | Where |
|---|---|---|
| Tabs | `Data`, `SQL`, `Notebooks`, `Packages`, `Access`, plus `Administration`, `Audit` when `identity.realm_administrator` | `governed.tsx:65`, `governed.tsx:188-196` |
| Project scope | `<select>` of deployments; `deployment` state | `governed.tsx:171-186` |
| Remount | `<ProjectWorkspace key={deployment + tab}>`: every tab or project switch discards all tab state | `governed.tsx:277-282` |
| Signed-out view | Rendered when `!auth?.authenticated \|\| !identity` | `governed.tsx:139-165` |

### Auth and session bootstrap

| Mode | Step | Detail | Where |
|---|---|---|---|
| Local | Launch | CLI prints a URL with `#launch=<hex>`; fragment removed from the address bar before use | `main.tsx:23-24`, `scripts/qualify.mjs:72-74,122` |
| Local | Session | `POST /api/session {token}` when a launch token is present, else `GET /api/session`. Response `csrf` kept in a module variable. Cookie session via `credentials: "same-origin"`. | `api.ts:50`, `api.ts:100-107`, `api.ts:61` |
| Local | Token reuse | Launch token is single use; replay returns 401 (observed in tests) | `scripts/qualify.mjs:134-138` |
| Local | Reload | No token: `GET /api/session` re-reads the CSRF value under the existing cookie | `scripts/qualify.mjs:172-175` |
| Local | Sign out | `POST /api/logout`, clears `csrf`, shows "Session closed..." | `api.ts:122-125`, `main.tsx:232-247` |
| Local | Deauth | `overview()` failing with 401 or 409 sets `authenticated=false`, `data=null`; all feature components unmount | `main.tsx:79-82` |
| Governed | Session | `GET /auth/v1/context` returns `{authenticated, csrf}` | `governed-api.ts:11-25`, `governed.tsx:80-83` |
| Governed | Sign in / out | Plain HTML form posts to `/auth/v1/login` and `/auth/v1/logout` with hidden `csrf` field (full-page navigation, OIDC redirect handled by server) | `governed.tsx:149-152`, `governed.tsx:258-261` |
| Governed | Session loss | Any 401 from control dispatches window event `governed-session-lost`; listener clears identity and re-reads context | `governed-api.ts:37-38`, `governed.tsx:107-111` |

### Global state

There is no store, context provider or query cache. State is `useState` in each feature component plus props from `App`.

| Kind | Item | Where |
|---|---|---|
| Module variable | `csrf` (local) | `api.ts:50` |
| Module variable | `csrf` (governed) | `governed-api.ts:2` |
| Module variable | `launch`, `governed`, `authentication` | `main.tsx:23-26` |
| `localStorage` | `supabricks.project.create.<data_dir>` = `{id, name, attempt}` | `new-project.tsx:28`, `new-project.tsx:102` |
| `sessionStorage` | `supabricks.import.source.<project id>` (staged source id) | `importer.tsx:78`, `importer.tsx:212` |
| `sessionStorage` | `supabricks.import.pending.<project id>` (load key) | `importer.tsx:79`, `importer.tsx:255` |
| `sessionStorage` | `supabricks.analytics.refresh:<data_dir>:<project id>` (refresh id) | `analytics.tsx:90`, `analytics.tsx:182` |
| `sessionStorage` | `supabricks.catalog:<data_dir>:<project id>` (pending command JSON) | `data.tsx:110`, `data.tsx:146-150` |
| `sessionStorage` | `supabricks:environment:<project id>:<worktree>` (pending key) | `notebooks/environment.tsx:43`, `notebooks/environment.tsx:51-61` |

Tests assert both storages are empty after first load and after the SQL journey (`scripts/qualify.mjs:128-130`, `scripts/workspace.mjs:443-445`) and in the governed app (`scripts/governed-qualify.mjs:100-102`).

### Polling and timers

| Poller | Interval | Requests | Gated by visibility? | Where |
|---|---|---|---|---|
| Overview refresh | 5000 ms | `GET /api/overview` | skips when `document.hidden` | `main.tsx:103-109` |
| SQL tab handles | 400 ms | `query_status` per pending tab | no | `workspace.tsx:230-267` |
| Branch operation | 600 ms while `pending` | `operation` | no | `workspace.tsx:268-297` |
| Table catalog handle | 400 ms while pending | `query_status` | no | `workspace.tsx:298-326` |
| Importer | 1000 ms | ingest `list`, `sources`, optional `source` | no (runs while panel closed) | `importer.tsx:121-144` |
| Analytics | 2000 ms | analytics `list`, `status`, `snapshot`, `refresh_status` | no | `analytics.tsx:98-159` |
| Sync panel | 2000 ms | sync `list`, `runs` | no | `sync.tsx:167-193` |
| Notebook contexts | 2000 ms when a context is bound | notebook `list` | no | `notebook.tsx:129-169` |
| Notebook snapshot refresh | 1000 ms until terminal | `notebook_refresh_status` | no | `notebook.tsx:170-196` |
| Kernel wait loop | 250 ms, 120 s deadline | notebook `list` | n/a | `notebook.tsx:275-295` |
| Environment panel | 2000 ms | environment `inspect`, optional `find` | yes (`visible`) | `notebooks/environment.tsx:101-123` |
| Project apply | 1500 ms while pending | project apply `status` | no | `projects.tsx:153-182` |
| Console reopen | 15 x 300 ms | project `reopen` | n/a | `projects.tsx:287-308` |
| Project creation | 180 x 1000 ms (re-sends `create`), then 50 x 300 ms `reopen` | project `create`, `reopen` | n/a | `new-project.tsx:107-134`, `new-project.tsx:64-85` |
| Catalog pending request | 1500 ms | apply `status` / publication `status` / `refresh_status` | n/a (Data unmounts) | `data.tsx:246-305` |
| Catalog metadata | 250 ms, 30 s deadline | metadata `poll` | n/a | `data.tsx:79-83` |
| Governed session | 5000 ms | context, `context`, `projects` | no | `governed.tsx:105-118` |
| Governed project | 5000 ms | `policy`, `branches`, optional catalog `list` | no | `governed.tsx:406-420` |
| Governed execution | 2000 ms once started; keeps polling after the execution finishes, stops only on a poll error or remount | runtime `poll` | no | `governed.tsx:426-456` |
| Governed waits | 1000 ms, 120 s deadline | `namespace`, `snapshot` | n/a | `governed.tsx:480-495`, `governed.tsx:500-514` |

Recurring implementation pattern: a `working`/`checking` re-entrancy flag, an `alive`/`stopped` flag set in effect cleanup, and a counter that discards stale responses (`main.tsx:64-70`, `analytics.tsx:83,104-124`, `data.tsx:145,152,168`, `projects.tsx:112-122`, `notebooks/environment.tsx:50,63-65`, `governed.tsx:69,78-88`).

### Error handling conventions

| Condition | Result | Where |
|---|---|---|
| `fetch` rejects (network or timeout) | `ApiError(503)`: "The local runtime is unavailable. Run supabricks doctor, then reopen the console." | `api.ts:73-78` |
| Body is not JSON | `ApiError(503)`: "Unexpected console response. Reopen with supabricks console." | `api.ts:80-87` |
| Non-2xx | `ApiError(value.error?.message ?? "The request failed.", response.status)` | `api.ts:88-92` |
| `api_version !== 1` | `ApiError(409)`: "This console and runtime are different versions. Reopen with supabricks console." | `api.ts:93-97` |
| Overview missing `capabilities.overview`, `branches[]` or `project.id` | `ApiError(409)`: "The runtime does not support this overview..." | `api.ts:110-119` |
| Upload XHR status not 200 | `Error`: "Upload interrupted, rejected or out of disk space. Select the file again." | `api.ts:428-436` |
| Governed context non-2xx | `GovernedError`: "Cannot reach sign-in. Retry when the runtime is available." | `governed-api.ts:17-21` |
| Governed control non-2xx | `GovernedError(value.error \|\| "Action unavailable. Refresh before retrying.")`; error body is `{error: string}` (local is `{error: {message}}`) | `governed-api.ts:36-43` |

Status codes the client branches on: 401 and 409 (deauth, `main.tsx:79`); `< 500` vs other for import load (`importer.tsx:282-290`); 401 in governed (`governed-api.ts:37`). Status codes observed in tests: 401 replayed launch token; 403 missing CSRF or foreign `Origin` (`scripts/workspace.mjs:288-302`); 400 unknown action (`:293-297`); 413 body with 61,000 bytes of padding (`:303-307`); 409 same id with changed body, or capacity exceeded (`:377-386`); 404 another session's handle (`:402-406`); 409 project-scoped actions on the home console (`scripts/project-create.mjs:54-60`).

Display conventions: errors go into a per-component `error` string rendered as `role="alert"` (usually `className="notice"`); progress and success use `role="status"`. Each feature file has its own `message(e)` fallback (`workspace.tsx:19`, `importer.tsx:30`, `analytics.tsx:14`, `projects.tsx:15`, `new-project.tsx:13`, `data.tsx:69`). Governed renders `String(e)`, which yields "Error: ..." (`governed.tsx:102,134,388`).

### Capability flags from `overview()`

| Flag (type) | Gates | Where |
|---|---|---|
| `capabilities.overview` (bool) | Required; otherwise overview throws 409 | `api.ts:111` |
| `capabilities.sql` (bool) | `Workspace` renders an "unsupported" paragraph instead of its UI (checked after hooks, so its pollers still run) | `workspace.tsx:474-480` |
| `capabilities.ingestion` (bool) | `Importer` panel inside Workspace | `workspace.tsx:679` |
| `capabilities.notebooks` (bool) | "Notebooks" nav button | `main.tsx:177` |
| `capabilities.notebook_environment_controls === 1` | `EnvironmentPanel`; stricter enablement of "Use prepared environment"; when absent, a CLI hint paragraph | `notebook.tsx:689-705`, `notebook.tsx:398-401`, `notebook.tsx:646-647` |
| `capabilities.catalog_workspace === 1` | "Data" nav button; input-mode `<select>` in Analytics and Notebooks; "Publish imported data" button | `main.tsx:150-158`, `analytics.tsx:231`, `notebook.tsx:543`, `importer.tsx:811` |
| `capabilities.project_creation === 1` | "+ New project" in the nav | `main.tsx:159-161` |
| `capabilities.analytical_workspace` | Truthy enables the "Analytics" engine button; `=== 1` mounts `Analytics` | `main.tsx:540`, `main.tsx:566-568` |
| `capabilities.project_packaging === 1` | "Project packages" nav button and `Projects` mount | `main.tsx:188-196`, `main.tsx:520-524` |
| `capabilities.sync_controls === 1` | Sync panel body; otherwise an "unavailable" status line | `sync.tsx:148`, `sync.tsx:275-279` |
| `managed_snapshot_scheduling`, `incremental_triggered`, `continuous_sync` (bool) | Enable the three "Sync mode" options and the submit button | `sync.tsx:240-245`, `sync.tsx:371-389` |
| `console_home` (top-level bool) | Home mode: hides Data, Database workspace, Notebooks, Project packages, stats and project details; shows "Projects" empty state with a second `NewProject` (not gated by `project_creation`) | `main.tsx:136-196`, `main.tsx:300,382-383,498,577` |
| `runtime.ready`, `runtime.needs_attention` | "Runtime ready" pill and stat | `main.tsx:110`, `main.tsx:221-228` |
| `runtime.generation` | Change resets SQL tabs, analytics sessions, sync panel, data view | `workspace.tsx:197-213`, `analytics.tsx:163-173`, `analytics.tsx:300`, `data.tsx:210` |

Declared but never read: `capabilities.sync_event_triggers`, `runtime.engine_enabled`, `Branch.observed_revision` (`api.ts:7,20,30`). Governed sync capabilities come from the `branches` response, not from overview (`governed.tsx:372`).

### Files

| File | Responsibility | Lines |
|---|---|---|
| `src/main.tsx` | Entry; token capture; app selection; local shell (sidebar, header, Overview); view state | 609 |
| `src/api.ts` | Local API client: `request`, session, overview, typed command unions, upload XHR | 797 |
| `src/workspace.tsx` | PostgreSQL workspace: branch ops, SQL tabs, table explorer, saved queries, connection reveal; exports `Results` | 1068 |
| `src/importer.tsx` | File import: stage, upload, inspect, map columns, load, job list | 844 |
| `src/analytics.tsx` | Spark SQL workspace: snapshots, sessions, query, comparison; hosts `SyncPanel` | 536 |
| `src/sync.tsx` | `SyncCommand` types and `SyncPanel` (shared by local and governed) | 698 |
| `src/data.tsx` | Catalog "Data" browser: assets, publications, datasets, plan review, provenance | 1047 |
| `src/projects.tsx` | Project packages: upload/verify/unpack, export/download, bind/attach, plan/apply, installed assets | 903 |
| `src/new-project.tsx` | "New project" `<dialog>`: create, resume, list and open projects | 253 |
| `src/notebook.tsx` | Notebook view: files, kernel lifecycle, run, save/rename/download | 841 |
| `src/notebooks/editor.ts` | `DocumentEditor`: JupyterLab `Notebook` widget, rendermime, sanitizer, execution loop | 310 |
| `src/notebooks/channel.ts` | `NotebookChannel`: ticketed kernel WebSocket, single execution at a time | 190 |
| `src/notebooks/environment.tsx` | `EnvironmentPanel`: Python package and environment operations | 458 |
| `src/governed.tsx` | Governed console: login, shell, project workspace, access, administration, audit | 1596 |
| `src/governed-api.ts` | Governed client: `session`, `control`, `workspace`, `requestKey` | 48 |
| `src/style.css` | Single global stylesheet for the local app (and shared classes used by governed) | 1676 |
| `src/governed.css` | Governed-only overrides under `.governed` | 105 |
| `src/ui/tokens.css` | Design tokens and `@font-face`; not imported by any production file | 169 |

## Backend calls by feature

Envelope: every local JSON response must carry `api_version: 1` (`api.ts:93`). `workspace()` and its siblings return `response.value`; `overview`, `session` and `notebooks/ticket` are read at top level (`api.ts:106,109,261`). "Target" is `{branch: <id>, revision: <number>}` (`api.ts:264`). Keys are `crypto.randomUUID()` unless stated.

### Session, overview, project home and project creation

| Operation | HTTP method + path | Command shape | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| Open session | `POST /api/session` or `GET /api/session` | `{token}` (POST only) | `csrf` | Token single use | none | `api.ts:100-107`, `main.tsx:26` |
| Overview | `GET /api/overview` | none | `project.{id,name}`, `worktree`, `data_dir`, `console_home`, `branches[].{id,name,parent_id,desired_state,revision,is_default,expired}`, `runtime.{ready,needs_attention,generation,postgres_major}`, `capabilities.*` | `runtime.generation` is the restart fence | 5 s | `api.ts:108-121`, `main.tsx:69` |
| Sign out | `POST /api/logout` | none | none | none | none | `api.ts:122-125`, `main.tsx:234` |
| List projects | W | `{action:"project", source:{kind:"current"}, command:{action:"list"}}` | `projects[].{source,name,worktree}` here; `imports[]` in Projects (same action) | none | on dialog open | `new-project.tsx:54-57`, `projects.tsx:120` |
| Create project | W | `{action:"project", source:{kind:"current"}, command:{action:"create", id, name, attempt}}` | `source`, `operation.{state,error}` | `id` and `attempt` are UUIDs saved to `localStorage` before sending; retry after failure keeps `id`, new `attempt` | Same command re-sent every 1 s, up to 180 times, until `succeeded` / `failed` / `cancelled` | `new-project.tsx:88-141` |
| Open project console | W | `{action:"project", source, command:{action:"reopen", environment:null}}` | `url` (optional `state`) | URL must be `http://127.0.0.1...` with `#launch=`; then `location.assign` | 50 x 300 ms until `url` | `new-project.tsx:63-86` |

UI limits: project name `maxLength 40`, pattern `[a-zA-Z0-9]([a-zA-Z0-9\-]{0,38}[a-zA-Z0-9])?`, lower-cased before sending (`new-project.tsx:95,198-199`).

### Databases and branches

| Operation | HTTP method + path | Command shape | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| Create root database | W | `{action:"create_database", name, key}` | `Operation.{id,status,next_step,steps,error}` | `key` | then `operation` | `workspace.tsx:585` |
| Create child branch | W | `{action:"create_branch", name, target, key}` | Operation | `key`, `target.revision` | then `operation` | `workspace.tsx:586-591` |
| Suspend / resume | W | `{action:"set_state", target, desired:"running"\|"suspended", key}` | Operation | `key`, `target.revision` | then `operation` | `workspace.tsx:519-527` |
| Delete branch | W | `{action:"delete_branch", target, key}` | Operation | `key`, `target.revision`; UI requires typing the branch name | then `operation` | `workspace.tsx:628-634` |
| Operation status | W | `{action:"operation", id}` | Operation; `status` in `pending\|succeeded\|superseded\|failed` | none | 600 ms while `pending`; then overview refresh | `workspace.tsx:276-282` |

UI limits: branch name `maxLength 63` (`workspace.tsx:615`). The request key is displayed (`workspace.tsx:673-677`). `mutate()` never retries (`workspace.tsx:327-348`).

### SQL queries and saved queries

| Operation | HTTP method + path | Command shape | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| Run SQL | W | `{action:"query", id, target, sql, read_only, max_rows, timeout_ms}` | `QueryHandle.{id,state,elapsed_ms,read_only,result,error.message}`; `result.{columns[].{name,type},rows,affected_rows}` | Client-chosen `id` is both idempotency key and handle. Same id + same body returns the same handle; changed body returns 409 (observed, `scripts/workspace.mjs:371-381`). Client blocks stale `target.revision`. | `query_status` every 400 ms while `running\|cancelling` | `workspace.tsx:378-423` |
| Query status | W | `{action:"query_status", id}` | QueryHandle | none | poll, plus manual "Check query status" | `workspace.tsx:241-244`, `workspace.tsx:1037-1040` |
| Cancel query | W | `{action:"cancel_query", id}` | QueryHandle | Session-owned handle (404 for other sessions, observed) | none | `workspace.tsx:955-958` |
| List saved | W | `{action:"saved_list"}` | `queries[].{id,revision,title}` | none | on mount and manual | `workspace.tsx:219-229` |
| Open saved | W | `{action:"saved_get", id}` | `Saved.{id,revision,target,title,sql}` | none | none | `workspace.tsx:776-779` |
| Save | W | `{action:"saved_put", id, expected_revision, target, title, sql}` | Saved | `expected_revision` (0 for new); `id` is a new UUID for a new query | none | `workspace.tsx:982-989` |
| Delete saved | W | `{action:"saved_delete", id, expected_revision}` | none | `expected_revision` | none | `workspace.tsx:800-804` |

UI limits: 8 tabs (`workspace.tsx:356,536`); row limit default 200, input range 1 to 1000 (`:367,914-915`); timeout default 10000 ms, range 100 to 30000 (`:368,927-928`); SQL `maxLength 32768` (`:890`); title `maxLength 120` (`:1008`); displayed text "at most 1,000 rows / 256 KiB; excess results fail" and "One statement" (`:882,974`). Server allows four concurrent SQL workers shared with the CLI (observed, `scripts/workspace.mjs:353-393`). Result grid virtualises at 34 px per row, 24 rows per window (`workspace.tsx:43-44`).

### Table exploration and preview

| Operation | HTTP method + path | Command shape | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| Load table catalog | W | `{action:"catalog", id, target}` | QueryHandle; rows as `[schema, table, column, type, "YES"\|...]` | client `id`, `target.revision` | `query_status` every 400 ms | `workspace.tsx:424-447`, `workspace.tsx:460-473` |
| Preview table | W | `{action:"preview", id, target, schema, table}` | QueryHandle shown in a new SQL tab | client `id`, `target.revision` | same as a query | `workspace.tsx:448-459`, `workspace.tsx:700-706` |

Displayed limit: "up to 1,000 columns" (`workspace.tsx:727-728`). The tab's visible SQL (`SELECT * ... LIMIT 200`) is decoration; the request is `preview`.

### Connection info

| Operation | HTTP method + path | Command shape | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| Reveal connection | W | `{action:"connect", target}` | `uri` | `target.revision` | none | `workspace.tsx:544-556` |

The URI is held in component state only, shown on explicit click, and dropped on branch change, revision change or runtime restart (`workspace.tsx:211,214-218`).

### Imports and ingestion

All commands are wrapped as `{action:"ingest", command:{...}}` (`api.ts:408-411`).

| Operation | HTTP method + path | Inner command | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| List jobs | W | `{action:"list"}` | `ImportJob[]`: `id,state,attempt,parsed_rows,copied_rows,committed_rows,retryable,source_released,load.{branch_id,schema,table,source_sha256}` | none | 1 s | `importer.tsx:84`, `data.tsx:166` |
| List staged sources | W | `{action:"sources"}` | `[].source.{id,display_name,state}` | none | 1 s | `importer.tsx:85` |
| Source status | W | `{action:"source", source}` | `status.source.{id,display_name,state,sha256,expires_at_ms}`, `status.inspection.{mapping,rows,source_schema}`, `status.error`, `preview` | `preview` counter | 1 s while a source is selected | `importer.tsx:100-103` |
| Begin upload | W | `{action:"begin", name, bytes}` | `source.id` | Source bound to the session (409 for others, observed) | none | `importer.tsx:206-210` |
| Upload bytes | `POST /api/upload/<source id>` | Raw `File` body, `Content-Type: application/octet-stream`, XHR | status 200 only | CSRF header required | Progress events; abortable; XHR timeout 600000 ms | `api.ts:412-445`, `importer.tsx:214` |
| Inspect | W | `{action:"inspect", source, mapping}` | none (result arrives via `source`) | bumps `preview` | via 1 s poll | `importer.tsx:216-220`, `importer.tsx:464-468` |
| Load | W | `{action:"load", key, preview, load:{version:1, project_id, branch_id, branch_revision, source_id, source_sha256, mapping, schema, table}}` | `ImportJob.id` | `key` (stored in `sessionStorage` before sending), `preview`, `source_sha256`, `branch_revision` | Job states `queued\|loading\|reconciling` are active; 1 s poll; auto-opens table on `succeeded` | `importer.tsx:252-295` |
| Dispose source | W | `{action:"dispose", source}` | none | none | none | `importer.tsx:404` |
| Cancel job | W | `{action:"cancel", id}` | none | none | via poll | `importer.tsx:798` |
| Retry job | W | `{action:"retry", id}` | none | same job id, `attempt` increments | via poll | `importer.tsx:806` |
| Job detail | W | `{action:"status", id}` | `state`, `error` | none | none | `importer.tsx:820-823` |

UI limits: file must be non-empty and at most 100 MiB; JSON array/document at most 10 MiB (`importer.tsx:162-174`); accepted extensions `.csv,.tsv,.json,.jsonl,.ndjson,.parquet` (`:347`); sample "limited to 100 rows" (`:491`); null-strings input `maxLength 4096`; column, schema, table `maxLength 63`; decimal precision 1 to 38; column types listed at `importer.tsx:32-44`; one active job at a time (`:750`).

### Analytics snapshots, sessions and Spark SQL

All commands are wrapped as `{action:"analytics", command:{...}}` (`api.ts:586-589`).

| Operation | HTTP method + path | Inner command | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| Latest snapshot | W | `{action:"snapshot", target}` | `epoch_id,ordinal,branch_id,database,source.lsn,observed_at_ms,published_at_ms,tables[]` or `null` | `target.revision` | 2 s | `analytics.tsx:126-132`, `data.tsx:161-164` |
| Publish snapshot | W | `{action:"refresh", target, key}` | `AnalyticalRefresh.{id,state,branch_id,error}` | `key`; id stored in `sessionStorage` | `refresh_status` every 2 s until `published\|failed\|cancelled` | `analytics.tsx:266-273`, `data.tsx:535-542` |
| Refresh status | W | `{action:"refresh_status", id}` | AnalyticalRefresh | none | 2 s; also once on mount from storage | `analytics.tsx:94`, `analytics.tsx:137-140`, `data.tsx:270-273` |
| Cancel refresh | W | `{action:"cancel_refresh", id}` | AnalyticalRefresh | none | via poll | `analytics.tsx:358` |
| List sessions | W | `{action:"list"}` | `AnalyticalSession[]` | Session-owned | 2 s | `analytics.tsx:107` |
| Session status | W | `{action:"status", id}` | `id,state,branch_id,epoch_id,expires_at_ms,error,metadata,query.{id,state,epoch_id,sql,columns,rows,truncated,error}` | none | 2 s for the active session | `analytics.tsx:109-112` |
| Open session | W | `{action:"open", target, key, catalog, epoch?}` | AnalyticalSession | `key`, `target.revision`, optional pinned `epoch` | Session reaches `ready` via poll | `analytics.tsx:280-289` |
| Run Spark SQL | W | `{action:"sql", id:<session id>, sql, max_rows, timeout_ms}` | AnalyticalSession (query embedded) | none; one query per session | Result read from `status` poll; query `running` then `complete` | `analytics.tsx:498-507` |
| Close / cancel session | W | `{action:"close"\|"cancel", id}` | AnalyticalSession | none | via poll | `analytics.tsx:443,453` |

UI limits: row limit 1 to 1000 (default 200), deadline 100 to 30000 ms (default 10000) (`analytics.tsx:81-82,478-491`); "Result truncated by the row or 256 KiB byte limit" (`:32`); displayed text: two slots shared with notebooks and CLI, 15 minute expiry, close after two minutes without a browser heartbeat (`:369-373`).

### Managed sync

Invocation: `SyncPanel` takes a `request: (command, service?) => Promise` prop (`sync.tsx:93-98`). Locally it is `localSync` = `{action:"analytics", command:{action:"managed_snapshots", command:<SyncCommand>}}` (`sync.tsx:97-98`, `analytics.tsx:299-305`). `SyncCommand` discriminates on `kind`, not `action` (`sync.tsx:15-41`).

| Operation | HTTP method + path | `SyncCommand` | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| List policies | W | `{kind:"list"}` | `Policy[]`: `id,branch_id,revision,state,config,last_success_at_ms,next_due_at_ms,last_epoch_id,error,pause_requested,authority_status,capture_status,continuous_status` | none | 2 s | `sync.tsx:150` |
| Run history | W | `{kind:"runs", id, limit:20}` | `Run[]`: `id,state,trigger,admitted_at_ms,epoch_id,source_lsn,refresh_id,published_artifact_id,error` | none | 2 s | `sync.tsx:155-159` |
| Inspect prerequisites | W | `{kind:"inspect", branch}` | `source_available,source_qualification,requirements[]` | none | none | `sync.tsx:319` |
| Create policy | W | `{kind:"create", branch, config, key}` | none (state via `list`) | `key`; whole command retained for exact retry | via poll | `sync.tsx:350-355` |
| Update policy | W | `{kind:"update", id, config, expected_revision, key}` | none | `key`, `expected_revision` | via poll | `sync.tsx:343-349` |
| Pause / resume / delete / run now | W | `{kind:"pause"\|"resume"\|"delete"\|"run_now", id, expected_revision, key}` | none | `key`, `expected_revision` | via poll | `sync.tsx:263-271` |
| Review resync | W | `{kind:"review_resync", id}` | `policy_id,expected_revision,review_hash,effect` | none | none | `sync.tsx:574` |
| Approve resync | W | `{kind:"resync", id, expected_revision, review_hash, key}` | none | `key`, `expected_revision`, `review_hash` | via poll | `sync.tsx:610-617` |
| Cancel run | W | `{kind:"cancel", id:<run id>, key}` | none | `key` | via poll | `sync.tsx:659-664` |

`SyncConfig` = `{limits?, mode: snapshot|triggered|continuous, strategy: full|incremental, schedule: {interval_seconds, timezone:"UTC", missed_run:"coalesce"}|null, continuous?: {freshness_ms, batch_interval_ms}}` (`sync.tsx:4-14,246-261`). `{kind:"get"}` is declared and never sent (`sync.tsx:18`). UI limits: schedule 0 to 2592000 s and either 0 or at least 60 (`sync.tsx:399-400,472`); freshness 1000 to 300000 ms; batch 200 to 60000 ms and not above freshness (`:412-424,473`); lag shown as known only when its observation is at most 5 s old (`:235-239`).

### Notebooks

| Operation | HTTP method + path | Command shape | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| List files | NC | `{action:"list"}` | `value.files: string[]` | none | on view show and manual | `api.ts:192-195`, `notebook.tsx:124` |
| Read | NC | `{action:"get", path}` | `value.{path,document,revision}` | none | none | `api.ts:196-199`, `notebook.tsx:217` |
| Save | NC | `{action:"save", path, document, expected_revision}` | `value.{path,revision}` | `expected_revision` string; `null` for new file or copy (existing name rejected, observed) | Editor made inert while saving | `api.ts:200-213`, `notebook.tsx:234-262`, `data.tsx:355-386` |
| Rename | NC | `{action:"rename", path, destination, expected_revision}` | `value.{path,revision}` | `expected_revision` | none | `api.ts:243-256`, `notebook.tsx:511-517` |
| List contexts | W | `{action:"notebook", command:{action:"list"}}` | `NotebookContext[]`: `id,generation,state,branch_id,epoch_id,epoch,environment,prepared_environment_id,environment_preparation_needed,error,expires_at_ms,catalog` | none | 2 s; 250 ms in `waitFor` | `api.ts:220-227`, `notebook.tsx:136,279` |
| Create context | W | `{action:"notebook", command:{action:"create", catalog, key, target, epoch, environment}}` | NotebookContext | `key`, `target.revision`; optional pinned `epoch` and `environment` from notebook metadata | followed by `start` | `notebook.tsx:349-356` |
| Start / restart / interrupt / shutdown | W | `{action:"notebook", command:{action, id, generation, key}}` | NotebookContext | `key`, `generation` | `waitFor` target states, 120 s deadline | `notebook.tsx:358-363,386-391,435-440,319-324` |
| Adopt environment | W | `{action:"notebook", command:{action:"adopt_environment", id, generation, key, environment}}` | NotebookContext | `key`, `generation` | `waitFor(["ready"])` | `notebook.tsx:411-420` |
| Refresh snapshot | W | `{action:"notebook_refresh", target, key}` | `{id,state,error}` | `key`, `target.revision` | `notebook_refresh_status` every 1 s until `published\|failed\|cancelled` | `notebook.tsx:590-599` |
| Refresh status / cancel | W | `{action:"notebook_refresh_status"\|"notebook_cancel_refresh", id}` | `{id,state,error}` | none | as above | `notebook.tsx:178-181,611-614` |
| Kernel ticket | `POST /api/notebooks/ticket` | `{id, generation}` | top-level `protocol`, `authorization_protocol` | `generation` | none | `api.ts:257-262`, `notebooks/channel.ts:81` |
| Kernel channel | `WS /api/notebooks/<id>/<generation>/channels` | Subprotocols `[protocol, authorization_protocol]`; binary frames in `v1.kernel.websocket.jupyter.org` format; only `execute_request` is sent | `execute_reply`, `status: idle`, `stream`, `display_data`, `execute_result`, `error`, `clear_output`, `update_display_data`, `execute_input` | Single-use connection; one pending execution | Completion = reply and idle both seen | `notebooks/channel.ts:8,28-66,76-128,132-173` |

`{action:"status", id, generation}` is declared for notebook lifecycle and never sent (`api.ts:154`). Limits: connect timeout 10 s (`channel.ts:97-100`); frame at most 2 MiB (`:30`); cell output at most 1 MiB (`:55`); cell source at most 64 KiB (`:140`). Notebook metadata written by the UI: `metadata.supabricks.binding` and `.outputs` (`{branch_id, epoch_id, environment, catalog}`), per-cell `metadata.supabricks_outputs` (`notebook.tsx:25-30,366-372,456-460`, `notebooks/editor.ts:230`). Outputs are stripped on save unless the user opts in (`notebooks/editor.ts:165-182`).

### Environments

All commands are wrapped as `{action:"environment", command:{...}}` (`api.ts:504-508`).

| Operation | HTTP method + path | Inner command | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| Inspect | W | `{action:"inspect"}` | `inputs,active_generation,preparation_needed,python_version,target,declaration.{state,requirements,error},protected_packages,environments[],operations[]` | `inputs {manifest, lock}` is the revision token | 2 s while visible | `notebooks/environment.tsx:64` |
| Find by key | W | `{action:"find", key}` | `operation` or `null` | lookup by idempotency key | after any failed submit and on each refresh while a key is pending | `notebooks/environment.tsx:69-71,143-145` |
| Initialize | W | `{action:"initialize", template:"base", key}` | none | `key` | operations in `inspect` | `notebooks/environment.tsx:138` |
| Manage | W | `{action:"manage", key, expected:<inputs>, change, offline}`; `change` is `{kind:"add",requirement}`, `{kind:"remove",package}`, `{kind:"sync"}`, `{kind:"lock"}`, `{kind:"adopt",path,expected}`, `{kind:"import_bundle",path}` | none | `key`, `expected` | operation state until `ready\|failed\|cancelled` | `notebooks/environment.tsx:124-153,244,268,299,385-389,406,414` |
| Read declaration | W | `{action:"declaration", path}` | `inputs` | none | none | `notebooks/environment.tsx:382-384` |
| Cancel | W | `{action:"cancel", id}` | none | none | via poll | `notebooks/environment.tsx:344` |

`{action:"status", id}` is declared and never sent (`api.ts:503`). UI limits: requirement `maxLength 1024`; bundle path must start with `/` (`environment.tsx:276,403`). `import_bundle` forces `offline: true` (`:136`).

### Project packaging, plan and apply

All commands are `{action:"project", source, command}` with a 130000 ms timeout (`api.ts:742-754`). `source` is `{kind:"current"}` or `{kind:"imported"|"created", id}`.

| Operation | HTTP method + path | Inner command | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| View | W | `{action:"view", target}` | `operation,worktree,inspection,source_error,binding_error,context,deployments,installed_source_sha256,installed` | none | on first show and manual | `projects.tsx:116-119`, `data.tsx:154,318-321` |
| List imports | W | `{action:"list"}` | `imports[].{source,name,worktree}` | none | with view | `projects.tsx:120` |
| Begin upload | W | `{action:"begin", bytes}` | `id`, `chunk_bytes` | none | none | `projects.tsx:207-210` |
| Upload chunk | W | `{action:"chunk", id, offset, hex}` | none | `offset` | sequential loop; cancellable between chunks | `projects.tsx:212-229` |
| Verify | W | `{action:"verify", id, target}` | `PackageReport.{archive_sha256,inspection,exclusions}` | none | none | `projects.tsx:231-235` |
| Dispose transfer | W | `{action:"dispose", id}` | none | none | none | `projects.tsx:197,244` |
| Unpack | W | `{action:"unpack", id, destination, target}` | `source` | `destination` is a client UUID | none | `projects.tsx:462-470` |
| Export preview | W | `{action:"export", target}` | `id,bytes,report` | none | none | `projects.tsx:429-436` |
| Download chunk | W | `{action:"download", id, offset}` | `hex` | `offset` | loop until `bytes` reached | `projects.tsx:250-269` |
| Create deployment | W | `{action:"bind", key, target}` | none | `key` (generated per source selection) | none | `projects.tsx:567-571` |
| Attach deployment | W | `{action:"attach", deployment}` | none | 409 on conflict (observed) | none | `projects.tsx:599-602` |
| Reopen console | W | `{action:"reopen", environment}` | `url` | URL validated as `http://127.0.0.1` | 15 x 300 ms; opens in a pre-opened blank tab | `projects.tsx:282-313` |
| Plan | W | `{action:"apply", command:{action:"plan", options:{adopt, datasets?}}}` | `ProjectPlan.{digest,steps[].{logical,kind,action,branch,database,initialization},retained,dependency_closure}` | none | none | `projects.tsx:655-658`, `data.tsx:308-311` |
| Apply | W | `{action:"apply", command:{action:"apply", plan, key}}` | `ProjectOperation.{id,key,state,next_step,plan,cancel_requested,error}` | `key` shown in an editable field; full `plan` object (with `digest`) is sent back | `status` every 1.5 s while `queued\|preparing\|activating` | `projects.tsx:705-717`, `data.tsx:213-224` |
| Find apply | W | `{action:"apply", command:{action:"find", key}}` | `operation` or `null` | lookup by key | manual recovery | `projects.tsx:738-743` |
| Apply status | W | `{action:"apply", command:{action:"status", id}}` | ProjectOperation | none | 1.5 s | `projects.tsx:161-164`, `data.tsx:256-259` |
| Cancel apply | W | `{action:"apply", command:{action:"cancel", id}}` | ProjectOperation | none | via poll | `projects.tsx:774-777` |
| Read installed asset | W | `{action:"apply", command:{action:"asset", logical}}` | `logical,content,revision` | none | none | `projects.tsx:834-837` |
| Copy asset to draft | W | `{action:"apply", command:{action:"draft", logical, path}}` | none | existing files not overwritten (observed) | none | `projects.tsx:881-888` |
| Dataset requirement draft | W | `{action:"apply", command:{action:"dataset_draft", logical, requirement, expected_manifest_sha256}}` | none | `expected_manifest_sha256` from a fresh `view` | none | `data.tsx:317-339` |

`{action:"installed"}` is declared and never sent (`api.ts:725`). UI limits: package 1 byte to 300 MiB (`projects.tsx:203`); file bytes travel as hex strings inside JSON; export enabled only for `format_version === 2` (`:425`); download name `project.sbproj` (`:275`).

### Catalog metadata, publications and datasets

`catalog(kind, command)` sends `{action:"catalog_<kind>", command}` (`api.ts:790-797`).

| Operation | HTTP method + path | Body | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| Provider health | W | `{action:"catalog_metadata", command:{action:"health"}}` | `catalog.{ready,state,mode}` | none | on load | `data.tsx:159` |
| List assets | W | `catalog_metadata` `{action:"list", branch, limit:100, after?}` | `assets[].{id,version,provider,kind,schema,name,state,observed_at_ms,snapshot_at_ms,comment,columns}`, `next` | cursor `after` | May return `{id, state:"running"}`; then `{action:"poll", id}` every 250 ms for 30 s; payload may be nested under `result` | `data.tsx:71-92,178-182,515-520` |
| Validate source | W | `catalog_metadata` `{action:"validate_source", id, expected_version}` | none | `expected_version` | same poll helper | `data.tsx:495-499` |
| Ensure namespace | W | `catalog_metadata` `{action:"ensure_namespace"}` | none | none | same poll helper | `data.tsx:552` |
| Publication preview | W | `catalog_publication` `{action:"preview", epoch_id}` | `epoch_id,preview_hash,source_revision,binding_revision,snapshot_at_ms,tables[]` | none | none | `data.tsx:553-558` |
| Publish | W | `catalog_publication` `{action:"publish", epoch_id, key, expected_preview, expected_source_revision, expected_binding_revision}` | `publication.{id,state,error}` | `key` plus three expected values; whole command stored in `sessionStorage` | `status` every 1.5 s | `data.tsx:593-603`, `data.tsx:225-234` |
| Unpublish | W | `catalog_publication` `{action:"unpublish", id, key, expected_binding_revision}` | `publication.{id,state,error}` | `key`, `expected_binding_revision`; `confirm()` first | `status` every 1.5 s until not `published` | `data.tsx:679-693` |
| Publication status | W | `catalog_publication` `{action:"status", id}` | `publication.{state,error}` | none | 1.5 s | `data.tsx:264-266` |
| Resume publication | W | `catalog_publication` `{action:"resume", id}` | none | none | none | `data.tsx:647-650` |
| Bound datasets | W | `catalog_datasets` `{action:"list"}` | `bindings[].{logical,state,dataset}` | none | on load | `data.tsx:155` |
| Owned publications | W | `catalog_datasets` `{action:"owned", after?}` | `items[]` (`PublicationChoice`), `next` | cursor | on load, "More" | `data.tsx:156-158,709-714` |
| Discover | W | `catalog_datasets` `{action:"discover", after?}` | `items[]`, `next` | cursor | manual | `data.tsx:819-824,869-874` |
| Describe | W | `catalog_datasets` `{action:"describe", target}` | `dataset` | none | none | `data.tsx:664-667,851-854` |
| References | W | `catalog_datasets` `{action:"references", target}` | rendered as raw JSON | none | none | `data.tsx:631-635` |
| Updates | W | `catalog_datasets` `{action:"updates", logical}` | `available.target` | none | none | `data.tsx:789-796` |

The Data view also calls project `view`/`plan`/`apply`/`status`/`dataset_draft`, analytics `snapshot`/`refresh`/`refresh_status`, ingest `list` and notebook `save` (rows above). Terminal states for the pending tracker: `succeeded|failed|cancelled|retired`, or `published` unless the command was `unpublish` (`data.tsx:282-284`). Handoffs: "Query" sets Analytics to catalog mode with an optional pinned epoch (`data.tsx:340-348`, `main.tsx:554-558`, `analytics.tsx:68-75`); "Notebook" saves a new `dataset-<8 hex>.ipynb` and suggests it in Notebooks (`data.tsx:349-388`, `notebook.tsx:531-541`).

### Governed console

Transport (`governed-api.ts`): `session()` = `GET /auth/v1/context`; `control(command)` = GC with the command as the JSON body; `workspace(command)` = `control({action:"workspace", command})`; `requestKey()` = `crypto.randomUUID()`. `call(action, extra)` in `governed.tsx:353-354` = `control({action, deployment, ...extra})`. `data(cmd)` (`governed.tsx:457-465`) = `call("data", {command:{...cmd, branch, expected_policy, key}})`. Responses are untyped (`Json = Record<string, any>`, `governed-api.ts:1`).

| Operation | HTTP method + path | Body | Response fields read | Idempotency / revision / fencing | Polling / long-running | Called from |
|---|---|---|---|---|---|---|
| Session context | `GET /auth/v1/context` | none | `authenticated`, `csrf` | none | 5 s | `governed-api.ts:11-25`, `governed.tsx:80` |
| Sign in / out | `POST /auth/v1/login`, `POST /auth/v1/logout` (HTML form) | `csrf` field | navigation | CSRF | none | `governed.tsx:149-152,258-261` |
| Identity | GC | `{action:"workspace", command:{action:"context"}}` | `label`, `realm_administrator`, `identity.{actor_id,realm_id,expires_ms}` | none | 5 s | `governed.tsx:85` |
| Projects | GC | `{action:"projects"}` | `projects[].{deployment_id,name}` | none | 5 s | `governed.tsx:86` |
| Create project | GC | `workspace` `{action:"create_project", name, key}` | `project.deployment_id` | `key` | none | `governed.tsx:125-129` |
| Policy | GC | `{action:"policy", deployment}` | `policy_revision` (whole object shown as JSON) | `policy_revision` is the fence for every write | 5 s | `governed.tsx:357` |
| Branches | GC | `workspace` `{action:"branches", deployment}` | `branches[].{id,name,state}`, `capabilities` | none | 5 s | `governed.tsx:358` |
| Catalog discovery | GC | `{action:"catalog", command:{action:"list", search:""}}` | `items[].{table,catalog,schema,name,publication,publication_revision}` | none | 5 s once loaded | `governed.tsx:466-479` |
| Data import | GC | `data` `{action:"import", archive_hex, branch, expected_policy, key}` | shown as JSON | `key`, `expected_policy` | none | `governed.tsx:599-605` |
| Data export | GC | `data` `{action:"export", branch, expected_policy, key}` | `result.export_id` | `key`, `expected_policy` | then `snapshot` | `governed.tsx:497-498` |
| Snapshot status | GC | `workspace` `{action:"snapshot", deployment, export}` | `state`, `publication.state` | none | 1 s up to 120 s | `governed.tsx:516,528,722-726` |
| Build analytical snapshot | GC | `{action:"data", deployment, command:{action:"publish", export, expected_policy}}` | `epoch_id` | `expected_policy` (no key, no branch) | then `snapshot` | `governed.tsx:519-525,737-743` |
| Namespace | GC | `workspace` `{action:"namespace", deployment, ensure}` | `namespace.state` | none | 1 s up to 120 s until `ready` | `governed.tsx:480-495` |
| Publication preview | GC | `workspace` `{action:"publication", deployment, command:{action:"preview", epoch_id}}` | `preview_hash,source_revision,binding_revision` | none | none | `governed.tsx:532-536,758-765` |
| Publish | GC | `workspace` `{action:"publication", deployment, command:{action:"publish", epoch_id, key, expected_preview, expected_source_revision, expected_binding_revision}}` | shown as JSON | `key` plus three expected values | none | `governed.tsx:782-793` |
| Sync | GC | `workspace` `{action:"sync", deployment, request:{command:<SyncCommand>, expected_policy, service_principal}}` | as in Managed sync | SyncCommand fields plus `expected_policy` | as in Managed sync | `governed.tsx:685-695` |
| PostgreSQL SQL | GC | `data` `{action:"sql", capability:"read"\|"write"\|"ddl", sql, branch, expected_policy, key}` | `result.rows` or `rows` (array of objects) | `key`, `expected_policy` | synchronous | `governed.tsx:897-900` |
| List sources | GC | `{action:"sources", deployment}` | `sources[].{asset,kind,revision}` | none | on mount and after save | `governed.tsx:402,541,554` |
| Read source | GC | `{action:"source", deployment, revision}` | `asset,contents,revision` | none | none | `governed.tsx:812-814` |
| Save source | GC | `{action:"save_source", deployment, asset, kind:"sql"\|"notebook", contents, expected_head, expected_policy, key}` | `revision` | `key`, `expected_head`, `expected_policy` | none | `governed.tsx:540-557` |
| Admit execution | GC | `{action:"admit_execution", deployment, source_revision, effective_principal, expected_policy, key}` | `id` | `key`, `expected_policy`, `source_revision` | then `runtime start` | `governed.tsx:561-566` |
| Start execution | GC | `{action:"runtime", deployment, command:{action:"start", id, datasets:[{publication, publication_revision, table}]}}` | shown as JSON | admitted `id` | then `runtime poll` | `governed.tsx:567-579` |
| Poll execution | GC | `{action:"runtime", deployment, command:{action:"poll", id}}` | shown as JSON (`state`, `result` parsed by tests) | none | 2 s | `governed.tsx:435-437` |
| Executions | GC | `{action:"executions", deployment}` | `executions[].{id,state,runtime_state,effective_principal_id}` | none | manual | `governed.tsx:913-914` |
| Stop execution | GC | `{action:"stop_execution", deployment, id, expected_policy, key}` | shown as JSON | `key`, `expected_policy` | none | `governed.tsx:928-932,989-993` |
| Project role | GC | `{action:"set_role", deployment, subject:{kind,id}, expected_policy, key, role\|null}` | shown as JSON | `key`, `expected_policy` | none | `governed.tsx:1128-1132` |
| Data grant | GC | `workspace` `{action:"policy", command:{action:"set_data_grant", deployment, subject, expected_policy, key, branch, capability, present}}` | shown as JSON | `key`, `expected_policy` | none | `governed.tsx:1167-1173` |
| Execution grant | GC | `workspace` `{action:"policy", command:{action:"set_grant", deployment, subject, expected_policy, key, grant, effective_principal, source_revision, present}}` | shown as JSON | `key`, `expected_policy` | none | `governed.tsx:1208-1215` |
| Directory | GC | `workspace` `{action:"directory"}` | `principals[].{id,label,kind,disabled}`, `groups[].{id,label}` | none | after every admin action | `governed.tsx:1247,1255` |
| Revoke sessions | GC | `workspace` `{action:"revoke", principal}` | shown as JSON | none | none | `governed.tsx:1290` |
| Disable / enable principal | GC | `workspace` `{action:"disable", principal, disabled}` | shown as JSON | none | none | `governed.tsx:1299,1309` |
| Create group / service principal | GC | `workspace` `{action:"group", label}` / `{action:"service", label}` | shown as JSON | none | none | `governed.tsx:1320,1327` |
| Group membership | GC | `workspace` `{action:"membership", group, principal, present}` | shown as JSON | none | none | `governed.tsx:1348` |
| Catalog authority status | GC | `workspace` `{action:"catalog", command:{action:"status"}}` | shown as JSON | none | none | `governed.tsx:1360` |
| Enroll catalog identity | GC | `workspace` `{action:"catalog", command:{action:"map_principal", principal}}` | shown as JSON | none | none | `governed.tsx:1370-1373` |
| Sharing plan | GC | `workspace` `{action:"catalog", command:{action:"plan", changes:[{publication, publication_revision, subject, tables, present}]}}` (or `changes: []`) | `id` (whole plan shown) | none | none | `governed.tsx:1383-1386,1439-1456` |
| Apply sharing | GC | `workspace` `{action:"catalog", command:{action:"apply", plan:<plan id>, key}}` | shown as JSON | `key`, plan id | none | `governed.tsx:1471-1478` |
| Audit page | GC | `workspace` `{action:"audit", after}` | `events[]`, `through` | cursor `after` | manual paging | `governed.tsx:1502-1515` |

Note the two different `catalog` and two different `policy` actions: a direct control action and a workspace-wrapped one each. UI limits: project name pattern `[a-z][a-z0-9_-]*`, `maxLength 63` (`governed.tsx:213-214`); imported `.sbdata` and `.ipynb` at most 22000 bytes (`:585`); notebook outputs are stripped client-side on import (`:587-597`). The governed Notebooks tab is a list of `<textarea>` cells (`governed.tsx:1541-1596`); it does not use JupyterLab or a kernel WebSocket. The Packages tab makes no calls (`governed.tsx:1003-1016`).

## Request conventions

| Topic | Convention | Where |
|---|---|---|
| Origin | Same-origin relative URLs only; `credentials: "same-origin"`, `cache: "no-store"` | `api.ts:59-62`, `governed-api.ts:12-14,27-30` |
| Local headers | `X-Supabricks-Console: 1` always; `Content-Type: application/json` when a body exists; `X-Supabricks-CSRF: <csrf>` once known | `api.ts:66-70` |
| Upload headers | `X-Supabricks-Console`, `X-Supabricks-CSRF`, `Content-Type: application/octet-stream` | `api.ts:420-423` |
| Governed headers | `Content-Type: application/json`, `X-CSRF-Token: <csrf>` | `governed-api.ts:31` |
| Timeouts | Local default 10000 ms (comment: server bounds JSON requests at 8 s after a 6 s admission check); project commands 130000 ms; upload 600000 ms; governed context 15000 ms; governed control 45000 ms; kernel connect 10000 ms | `api.ts:55,63-65,751,424`, `governed-api.ts:15,33`, `notebooks/channel.ts:97-100` |
| Version check | Every local JSON response must have `api_version === 1`, else a 409 `ApiError`. `dist/console.json` also carries `api_version: 1`. | `api.ts:93-97`, `scripts/manifest.mjs:27` |
| Body size | A 61,000-byte padded command returns 413 (observed). Large payloads use the streaming upload route or hex chunks sized by the server's `chunk_bytes`. | `scripts/workspace.mjs:303-307`, `projects.tsx:207-225` |
| One command per request | Every feature call is a single POST with a discriminated `action` (and nested `command.action` / `command.kind`); no batching | `api.ts:338-340` |

Idempotency key handling:

| Key lifetime | Features | Where |
|---|---|---|
| New UUID per click, not retained | Branch ops; notebook lifecycle and refresh; analytics open and refresh; governed writes | `workspace.tsx:526,585,590,633`, `notebook.tsx:323,352,362,390,416,439,597`, `analytics.tsx:271,287`, `governed-api.ts:48` |
| Client-chosen id that doubles as the handle | SQL `query`, `catalog`, `preview` | `workspace.tsx:388,427,451` |
| Retained in memory for exact retry | Sync writes (whole command) | `sync.tsx:139-142,210-212,300-304` |
| Retained in `sessionStorage` | Import load key; environment key; catalog pending command | `importer.tsx:254-255`, `notebooks/environment.tsx:126-127`, `data.tsx:212` |
| Retained in `localStorage` | Project creation `{id, name, attempt}` | `new-project.tsx:102` |
| Visible and editable | Project apply key; request key shown for branch ops | `projects.tsx:724-732`, `workspace.tsx:673-677` |

`Target {branch, revision}` use: built from the current overview branch (`workspace.tsx:15-18`); each SQL tab stores its own target and never follows the navigation branch; the client refuses to run when the branch is missing, expired or at a different revision, and requires an explicit "Rebind" (`workspace.tsx:176-179,380-387,850-864`); the importer applies the same check plus `desired_state === "running"` (`importer.tsx:243-251`).

Other revision and fencing fields in use: `expected_revision` (saved queries: number; notebook files: string or null; sync policy: number); context `generation`; `runtime.generation`; environment `expected {manifest, lock}`; import `preview` + `source_sha256` + `branch_revision`; apply `plan` (with `digest`); `expected_manifest_sha256`; `expected_preview` / `expected_source_revision` / `expected_binding_revision`; `review_hash`; asset `expected_version`; governed `expected_policy`, `expected_head`.

Long-running operations: submission returns a handle or operation with a state; the client polls by id until a terminal state.

| Handle | Non-terminal states the client checks | Terminal handling | Where |
|---|---|---|---|
| Branch `Operation.status` | `pending` | any other value stops polling and refreshes overview | `workspace.tsx:269,282` |
| `QueryHandle.state` | `running`, `cancelling` | `succeeded`, `failed`, `cancelled` | `workspace.tsx:21-22`, `api.ts:276` |
| `ImportJob.state` | `queued`, `loading`, `reconciling` | `succeeded` triggers auto-open; `failed` + `retryable` shows retry | `importer.tsx:28-29,115-119,803` |
| Analytics / notebook refresh | anything but `published`, `failed`, `cancelled` | listed states | `analytics.tsx:16-17`, `notebook.tsx:71-73` |
| Analytical query | `running` | `complete` enables comparison | `analytics.tsx:200,515` |
| `NotebookContext.state` | `starting`, `busy`, `interrupting`, `stopping` | `ready`; `failed`, `lost`, `expired` throw | `notebook.tsx:19-23,285-289` |
| `EnvironmentOperation.state` | anything but `ready`, `failed`, `cancelled` | listed states | `notebooks/environment.tsx:12-13` |
| `ProjectOperation.state` | `queued`, `preparing`, `activating` | `succeeded` or other | `projects.tsx:13-14` |
| Sync `Run.state` | `queued`, `starting`, `running` | other | `sync.tsx:103-104` |
| Catalog metadata | `running` | result or `error` | `data.tsx:80-88` |

Unknown outcomes and lost replies. The stated rule in UI text is that requests are never replayed automatically.

| Feature | Recovery mechanism | Where |
|---|---|---|
| SQL | Tab marked failed with "was not replayed"; "Check query status" re-reads the same id | `workspace.tsx:411-419,1030-1051`; test `scripts/workspace.mjs:311-338` |
| Branch ops | No retry; message tells the user to refresh inventory; poll failure names the operation id | `workspace.tsx:340-344,285-288` |
| Import load | Key stays in `sessionStorage`; `uncertain` disables further loads until the user picks a new file; cleared on a `< 500` error | `importer.tsx:254-291,749,757-762,191-192` |
| Analytics | Message "Admission may have completed..."; state recovered by the 2 s `list` poll | `analytics.tsx:189-192`; test `scripts/analytics.mjs:218-240` |
| Sync | Exact command kept; "Retry exact sync request" resends same key and revision; "Dismiss retry after inspection" | `sync.tsx:294-316`; test `scripts/sync.mjs:48-76` |
| Environment | `find` by key after any failed submit and on each refresh; "Clear request confirmed unsubmitted" | `notebooks/environment.tsx:62-79,141-151,439-449` |
| Project apply | `uncertain` flag; "Recover apply by key" calls `find`; `view.operation` also restores the latest operation | `projects.tsx:125-134,705-717,733-758` |
| Project creation | Same `{id, attempt}` re-sent; request restored from `localStorage` after reload ("Continue setup") | `new-project.tsx:40-53,93-131` |
| Catalog | Stored command resubmitted by "Recover last request"; "Dismiss request tracking" | `data.tsx:211-245,445-461` |
| Kernel channel | Connection is single use; close or error rejects the pending execution; user must click "Reconnect kernel" or "Attach"; cells never rerun | `notebooks/channel.ts:18,67-74,174-181`, `notebook.tsx:675-682,791-809` |
| Runtime restart | SQL handles cleared with a warning; analytics sessions cleared; sync panel remounted | `workspace.tsx:197-213`, `analytics.tsx:163-173,300` |

Kernel WebSocket authentication: `POST /api/notebooks/ticket {id, generation}` returns `protocol` and `authorization_protocol`; the client opens `ws(s)://<origin>/api/notebooks/<id>/<generation>/channels` passing both as WebSocket subprotocols, and requires the negotiated protocol to equal `v1.kernel.websocket.jupyter.org` (`notebooks/channel.ts:81-107`). No token appears in the URL. Each connect requests a new ticket.

## UI building blocks that exist today

There is no component library and no shared `components/` directory. Reusable pieces, including informal ones:

| Block | Kind | Notes | Where |
|---|---|---|---|
| `Results` | React component (exported) | Virtualised result table; fixed 34 px rows; each cell is a button that copies its value; NULL and empty-string rendering; used by PostgreSQL and Spark results | `workspace.tsx:40-128`, `analytics.tsx:35-43` |
| `SyncPanel` | React component (exported) | Only feature component parameterised by a transport function; used by local and governed | `sync.tsx:106-698` |
| `QueryResult` | local component | Spark query state + `Results`; carries `data-query-id` | `analytics.tsx:19-48` |
| `Graph` | local component | Package resource graph table | `projects.tsx:27-81` |
| `NewProject` | React component | The only modal; native `<dialog>.showModal()` | `new-project.tsx:16-253` |
| `Mark` | local component | Logo SVG | `main.tsx:31-49` |
| `Result` (governed) | local component | Renders `rows` as a table, anything else as `<pre class="governed-result">` JSON | `governed.tsx:21-48` |
| `Field` (governed) | local component | Label + control with generated id | `governed.tsx:49-59` |
| `DatasetList`, `Access`, `Administration`, `Audit`, `NotebookEditor` | local components | Governed tab bodies | `governed.tsx:1030,1066,1229,1497,1541` |
| `DocumentEditor`, `newDocument` | non-React class / function | JupyterLab widget wrapper; UI independent | `notebooks/editor.ts:27,50` |
| `NotebookChannel` | non-React class | Kernel transport; UI independent | `notebooks/channel.ts:19` |
| `metadata()` | async helper | Submit-then-poll for catalog metadata | `data.tsx:71-92` |
| `localSync` | function | Local transport for `SyncPanel` | `sync.tsx:97-98` |
| Formatters | functions | `date` (three copies), `number`, `shellQuote`, PostgreSQL `quote`, Spark backtick `quote`, `sqlFor`, `hex`, `targetOf`, `normalized` | `analytics.tsx:18`, `sync.tsx:99-102`, `data.tsx:64-68`, `main.tsx:116`, `workspace.tsx:15-23`, `projects.tsx:17`, `notebooks/environment.tsx:21` |
| State predicates | functions | `pending`, `active`, `terminal`, `working`, `live`, `available` | `workspace.tsx:21`, `importer.tsx:28`, `analytics.tsx:16`, `sync.tsx:103`, `projects.tsx:13`, `notebooks/environment.tsx:12`, `notebook.tsx:19-23` |
| Busy/error wrappers | functions, duplicated per file | `perform` / `run` set a busy flag, clear the error, catch into `error` | `notebook.tsx:87-101`, `notebooks/environment.tsx:80-94`, `projects.tsx:136-147`, `data.tsx:189-202`, `governed.tsx:379-396,1242-1253` |

Native browser dialogs are used instead of components: `window.confirm` (`notebook.tsx:200,334,379,404`, `data.tsx:680`), `window.prompt` (`notebook.tsx:237,509`), `window.open` (`projects.tsx:284`).

CSS organisation:

| File | Facts |
|---|---|
| `src/style.css` (1676 lines, about 330 rule blocks) | One global stylesheet imported at `main.tsx:8`. Plain class selectors; no CSS modules, no preprocessor, no custom properties defined (three `var(--x, fallback)` uses). Colours are hard-coded hex values. Fonts are system stacks: Inter/system sans (`:2-7`), SFMono/Consolas (`:46`), Georgia serif for headings (`:234,898`). No `@font-face`. Breakpoints at 1500, 1100, 1050, 800 and 760 px (`:559,576,608,1062,1067,1194`). Shared class vocabulary: `.shell`, `.sidebar`, `.workspace`, `.page-heading`, `.eyebrow`, `.button` (+ `.primary`, `.danger`), `.text-button`, `.panel`, `.panel-heading`, `.notice`, `.muted`, `.subtle`, `.table-scroll`, `.empty`, `.state`, `.local-pill`, `.runtime-pill`, `.sr-only`, `.skip`. |
| `src/governed.css` (105 lines) | Overrides scoped under `.governed`; imported by `governed.tsx:19`, so it ships in the governed lazy chunk. Governed reuses `.shell`, `.sidebar`, `.button`, `.notice`, `.empty`, `.table-scroll` from `style.css`. |
| `src/ui/tokens.css` (169 lines) | `.sb-theme` scoped semantic tokens, dark theme (`:117`), compact density (`:158`), four `@font-face` rules for IBM Plex (`:3-30`). Not imported by any file under `src/`, `index.html`, `scripts/` or config; `src/ui/README.md:5-6` states the same. |
| `src/ui/fonts/` | Four WOFF2 files, `LICENSE.txt` (OFL-1.1), `provenance.json`. Not part of the current build output because nothing imports them. |
| JupyterLab CSS | `@jupyterlab/theme-light-extension/style/theme.css` and `@jupyterlab/notebook/style/index.js` imported in `notebooks/editor.ts:24-25` (notebook lazy chunk). Local overrides: `.supabricks-notebook` fixed 680 px height and a `::before` label driven by `data-execution-state` (`style.css:1181-1193`). |

How much is reusable: the transport and embedding layer is separable from the UI and can be kept as is (`api.ts`, `governed-api.ts`, `notebooks/channel.ts`, `notebooks/editor.ts`, the `SyncCommand`/`SyncConfig` types). `Results` (virtualisation and cell semantics) and `SyncPanel` (transport injection) are the only components designed for reuse. Every other feature file is a single component of 250 to 1600 lines that mixes requests, polling, state and markup; there are no shared presentational primitives (buttons, inputs, tables, dialogs, toasts, tabs) to carry over, and the governed client is untyped.

## Things the new UI must keep working

### JupyterLab embedding and CSP

| Constraint | Detail | Where |
|---|---|---|
| Nonce source | `<meta name="supabricks-style-nonce" content="...">` is generated by the host when it serves the page; it is not in `index.html`. Missing meta yields an empty nonce. | `README.md:72-73`, `index.html` |
| Consumer 1: typestyle | Before importing the notebook module, a `<style>` element with `nonce` is appended to `<head>` and registered with `typestyle`'s `setStylesTarget`. Order matters: target first, then `import("./notebook")`. | `main.tsx:10-20` |
| Consumer 2: CodeMirror | Editor extension `csp-nonce` sets `EditorView.cspNonce` from the same meta | `notebooks/editor.ts:62-72` |
| CSP regressions fail tests | Any console error matching `/Content Security Policy\|violates.*policy/i` fails qualification | `scripts/qualify.mjs:115-121`, `scripts/qualify-notebooks.mjs:115-121`, `scripts/qualify-environments.mjs:124-130` |
| No external requests | Tests abort and record every request whose host is not `127.0.0.1` and assert the list is empty | `scripts/qualify.mjs:105-112,344` |
| Inline styles | Two React `style={{height}}` props (virtual-scroll spacers) are the only inline styles in `src/`. No `dangerouslySetInnerHTML`, no `innerHTML`. | `workspace.tsx:78,118` |
| Widget construction | `Notebook` from `@jupyterlab/notebook` with `NotebookModel`, `RenderMimeRegistry`, `CodeMirrorEditorFactory.newInlineEditor`, `CodeMirrorMimeTypeService`, `windowingMode: "none"`, attached via `Widget.attach(widget, host)`; class `supabricks-notebook` added | `notebooks/editor.ts:130-151` |
| Languages | Only Python and Markdown registered | `notebooks/editor.ts:55-58` |
| Model binding | Extra extension `model-binding` wires `ybinding` to the cell's shared Y text and undo manager | `notebooks/editor.ts:73-83` |
| Output MIME allowlist | `text/plain`, jupyter stdout/stderr, `text/markdown`, `text/html`, `image/png`, `image/jpeg`; every render forced to `trusted: false` | `notebooks/editor.ts:85-112` |
| HTML sanitiser | Attribute allowlist: `*`: class, title, aria-label; `a`: href, title; `img`: alt, width, height; `td`/`th`: colspan, rowspan (+ scope). Test asserts scripts do not run and no request is made from output HTML. | `notebooks/editor.ts:113-129`, `scripts/notebooks.mjs:223-247` |
| Read-only during save and run | `model.readOnly`, `widget.node.inert = true`, per-cell editor `readOnly`. Test asserts the `inert` property on `.supabricks-notebook`. | `notebooks/editor.ts:198-206`, `scripts/notebooks.mjs:136-142` |
| Execution state marker | `cell.node.dataset.executionState` = `running\|succeeded\|failed\|interrupted` | `notebooks/editor.ts:232,278,292-298` |
| Keyboard | Shift+Enter captured on the host element and mapped to "Run cell" | `notebook.tsx:826-836` |
| Unload guard | `beforeunload` prompt when the buffer is dirty | `notebook.tsx:107-113` |
| Editor lifetime | Created once on mount against a host `<div>`; `widget.update()` when the view becomes visible; disposed on unmount | `notebook.tsx:102-128` |
| File format | Saved notebooks pass `nbformat.validate` (test); kernelspec name `supabricks`; `nbformat 4.5`; cell ids are UUIDs | `scripts/qualify-notebooks.mjs:134-138`, `notebooks/editor.ts:27-49` |

### Build contract

| Item | Fact | Where |
|---|---|---|
| Build command | `tsc --noEmit && vite build && node scripts/manifest.mjs` | `package.json:11` |
| `dist/console.json` | `{api_version: 1, files: {<relative path>: <sha256>}}` covering every file under `dist/` except itself; any non-regular file is an error | `scripts/manifest.mjs:11-28` |
| `build/console-source.json` | `{manifest_sha256, repository: "https://github.com/supabricks/console", commit, dirty, package_lock_sha256}`; requires `git` and a git checkout (`rev-parse HEAD`, `status --porcelain`) | `scripts/manifest.mjs:9-10,29-47` |
| Release rule | Platform assembly requires a clean build of the pinned commit; `dist/` is packaged under `share/console` | `README.md:47-55` |
| Ignored outputs | `dist/`, `build/`, `test-results/`, `playwright-report/` | `.gitignore` |
| Licence inventory | `licenses/index.json`: 53 package entries (path, version, licence file, sha256, source URL) pointing at 8 licence texts, for npm packages whose tarballs omit a licence file. Dependency upgrades must update it; assembly checks version and checksum and never downloads. | `licenses/README.md:1-12`, `licenses/index.json` |
| Font provenance | `src/ui/fonts/provenance.json`: IBM/plex commit `763c36ef...`, OFL-1.1, unmodified, per-file source URL, sha256 and byte size for four WOFF2 files and `LICENSE.txt`. Adoption requires the licence in shipped notices and the fonts in the release inventory. | `src/ui/fonts/provenance.json`, `src/ui/README.md:17-21` |
| `vite.config.ts` | Only `plugins: [react()]` and `build: {target: "es2022", sourcemap: false}`. No `base` (Vite default `/`), no manual chunking, no dev-server proxy. Chunks come from the three dynamic imports in `main.tsx:11,19,28`. | `vite.config.ts:4-7` |
| Asset paths | The CI audit test serves `/assets/*` from `dist/assets/` and `index.html` for every other path, with content types only for `.js` and `.css` | `scripts/governed-audit-test.mjs:31-35` |
| TypeScript | `strict`, target ES2022, `moduleResolution: Bundler`, `include: ["src"]` (scripts are not type-checked) | `tsconfig.json` |
| Engines and versions | Node `>=20.19.0` (CI and README use 22); all dependencies pinned to exact versions: react / react-dom 19.2.8, vite 8.2.2, @vitejs/plugin-react 6.1.1, typescript 5.9.3, @playwright/test 1.63.0, @jupyterlab/{notebook,rendermime,codemirror,docregistry,cells,nbformat,markedparser-extension,theme-light-extension} 4.6.3, @jupyterlab/services 7.6.3, @jupyterlab/apputils 4.7.3, @lumino/widgets 2.9.0, @jupyter/ydoc 4.1.1, @codemirror/view 6.43.11, typestyle 2.4.0. Lockfile v3, 338 package entries. | `package.json:7-40` |
| Runtime host | Opening `dist/index.html` from disk is not a functioning runtime; the platform binary serves the assets, `/api/` and the nonce | `README.md:72-77` |

## Test and qualification inventory

### `package.json` scripts and CI

| Entry | Runs | Notes |
|---|---|---|
| `npm run build` | `tsc --noEmit && vite build && node scripts/manifest.mjs` | `package.json:11` |
| `npm test`, `npm run qualify` | `node scripts/qualify.mjs` | Throws without `--binary` and `--report` (`scripts/qualify.mjs:22-25`) |
| `.github/workflows/ci.yml` (only workflow) | On pull requests and pushes to `main`; matrix `ubuntu-latest`, `macos-15`; Node 22; 10 minute timeout. Steps: `npm ci`, `npm run build`, `npx playwright install --with-deps chromium`, `node scripts/governed-audit-test.mjs`, `node --check` on every `scripts/*.mjs`, upload `dist/` and `build/console-source.json`. | `ci.yml:1-37` |

This repository's CI runs one browser test (the mocked audit test). Every real-binary script is run elsewhere; `README.md:93-97` assigns that to the platform's native-release CI. There are no unit tests, no test runner config, and no lint or format config in the repository.

### Scripts

All real-binary scripts obtain the console URL the same way: run `<binary> console --no-open` (JSON on stdout), read `.url` (which carries `#launch=<hex>`), and `page.goto(url)`. Browser is headless Chromium via `@playwright/test`; viewport 1440 x 960 or 1440 x 1000.

| Script (lines) | Role | Launch and fixture | Journeys covered |
|---|---|---|---|
| `qualify.mjs` (400) | Runner | Args `--binary --report` (required), `--bundle --helpers` (source mode: `up --bundle --helpers`), `--python --worker` (`analytics configure`), `--slice analytics\|sync`, `--sync true`, `--screenshot`, `--sync-screenshot`. Temp root `/tmp/sb-c01-*`, project dir named `app ' with spaces`, `SUPABRICKS_DATA_DIR` env, `PG*`/`AWS_*`/proxy env removed, port 5432 deliberately occupied. CLI: `init`, `console --no-open --project P`. | Empty project, fragment consumed, token replay 401, copy/paste create command, branch list and filter, reload and relaunch, then `workspace.mjs`, `ingestion.mjs`, `analytics.mjs`, optional `sync.mjs`, `projects.mjs`, 390 px viewport, console SIGKILL and reopen, `down` and restart, `project-create.mjs`, sign out, no external requests or CSP errors, `installation verify` |
| `workspace.mjs` (479) | Module | Uses runner's page | SQL write/read with exact numerics, save query, create child branch, per-tab binding, table explorer and preview, row/byte limit errors, virtual scroll to row 1000, cancel, reveal connection, suspend/resume/delete with stale-tab warnings, raw API checks (CSRF, origin, 413, unknown action, duplicate id, four-worker cap, cross-session 404), lost reply recovery, reload restores nothing but saved text |
| `ingestion.mjs` (477) + `formats.mjs` (52) | Module | Uses runner's page; `fixtures/orders.csv`, `formats.*`, `document.json` | Raw upload rejection cases, aborted upload, keyboard file chooser, stale preview 409, mapping edit and approval, load, reload reconnect, large file cancel mid-COPY, drag and drop, failed job retry, dispose, JSONL / JSON / Parquet / JSON document formats |
| `analytics.mjs` (411) | Module | Uses runner's page | CSV import, publish snapshot, open session, Spark SQL result, retained comparison, capacity error, foreign handle 404, reload reattach, lost SQL reply, truncation, cancel, failed and cancelled refresh, TTL expiry, lost heartbeat cleanup, narrow viewport |
| `sync.mjs` (188) | Module | Only when `--sync true` | Inspect prerequisites, continuous mode acknowledgement, lost create reply and exact retry, narrow viewport, pause, review and approve resync, resume, delete, older-runtime capability response |
| `projects.mjs` (382) | Module | Needs `cliAt`, `root`, `binary` | Invalid package, cancel chunked upload with draft preserved, verify and unpack, create deployment, plan equals CLI plan, stale apply, lost apply reply and recover by key, view installed asset, draft copy, export byte-identical to CLI, attach conflict 409, failed environment preparation, reopen in new tab (popup) |
| `qualify-projects.mjs` (128) | Runner for `projects.mjs` | `--binary --report` [+ `--bundle --helpers --python --worker --screenshot`]; `/tmp/sb-pk06-*`; `init packaging-host` | as `projects.mjs` |
| `project-create.mjs` (375) | Module + standalone `main` | Standalone needs `--binary --bundle --helpers --report`; copies the binary; `up` then `console --no-open` from an empty directory (home console) | Home console refuses project-scoped actions (409), name validation, lost create reply + reload + "Continue setup", origin changes to the new project console, project list and reopen, CSRF and server-side name checks, two-project isolation |
| `notebooks.mjs` (329) | Module | Uses runner's page | Start kernel, run cell with Spark query, refresh snapshot isolation, restart, start on latest, run all, save with native prompt, inert during save, rename, on-disk conflict, download, save copy conflict, stop, reopen, interrupt, HTML sanitising and PNG output, opt-in outputs with provenance, Markdown cell, reload during execution and attach without replay |
| `qualify-notebooks.mjs` (161) | Runner for `notebooks.mjs` | `--binary --report` [+ source options]; `/tmp/sb-nb-ui-*`; `init`, `up`, `database create main --wait`, seed SQL; passes `--project` and `--data-dir` | plus `nbformat.validate` on saved files using the bundled Python |
| `environments.mjs` (377) | Module | Uses runner's page; second project in a second context | Inspect-only on open, add package online, explicit adoption keeps epoch, version isolation, failed resolution, offline prepare, lost reply recovered by key, cancel, missing lock, stale declaration fence, cache bounds, `%pip` guidance, saved provenance, second project isolation, offline bundle import, remove package, older-runtime capability response |
| `qualify-environments.mjs` (190) | Runner for `environments.mjs` | Same fixture as notebooks runner | as `environments.mjs` |
| `qualify-catalog.mjs` (466) | Runner | `--binary --root --report`; expects a pre-assembled installed fixture with a managed catalog; home console; allows `127.0.0.1`, `localhost`, `[::1]`; auto-accepts dialogs | Create producer and consumer projects in the UI, import and publish, bind dataset with lost apply reply and "Recover last request", CSRF and foreign-project checks, Spark query of bound dataset, schema drift validation, historical epoch handoff, reviewed update, notebook handoff, reviewed unbind, provider unavailable, withdraw publication |
| `governed-qualify.mjs` (731) | Runner | `--config file.json` with `origin`, `password`, `root`, `report`, `installedQualification`. Launches no binary. Two contexts (alice, bob), `ignoreHTTPSErrors`. Navigates to `<origin>/auth/v1/console`, clicks "Sign in", fills the IdP page via `#username`, `#password`, `#kc-login`. | Independent sessions and cookie flags, admin enrolment, create project, grants, `.sbdata` import, snapshot publication, sharing plan, filtered discovery, bound Spark execution, isolation checks, service principal use, revocation during execution, forged admin call 403, audit paging, revoked session |
| `governed-sync.mjs` (428) | Runner | Same config and login as above | Governed sync under service grants: create continuous policy, epoch advance, mode change, manual run, service revocation blocks sync |
| `governed-audit-test.mjs` (74) | Runner (CI) | No binary. Serves `dist/` (or `CONSOLE_TEST_DIST`) through `page.route` at `http://audit.test`, mocks `/auth/v1/context` and `/auth/v1/control` | Audit tab: auto load, refresh, next page, cursor order, error releases controls |
| `manifest.mjs` (48) | Build step | none | Asset inventory (see Build contract) |

### How tests locate UI

Counts are single-line `grep` matches across `scripts/*.mjs`; multi-line calls are under-counted slightly.

| Script | `getByRole` | `getByLabel` | `getByText` | `.locator(css)` | Raw API requests | `page.route` |
|---|---|---|---|---|---|---|
| `qualify.mjs` | 17 | 0 | 2 | 2 | 1 | 1 |
| `workspace.mjs` | 62 | 0 | 4 | 20 | 14 | 1 |
| `ingestion.mjs` | 20 | 20 | 1 | 6 | 5 | 0 |
| `formats.mjs` | 3 | 9 | 3 | 4 | 0 | 0 |
| `analytics.mjs` | 26 | 5 | 1 | 11 | 4 | 2 |
| `sync.mjs` | 21 | 2 | 0 | 1 | 0 | 2 |
| `projects.mjs` | 62 | 13 | 0 | 2 | 3 | 2 |
| `project-create.mjs` | 17 | 5 | 1 | 3 | 4 | 2 |
| `notebooks.mjs` | 62 | 2 | 3 | 17 | 0 | 1 |
| `environments.mjs` | 12 | 11 | 2 | 11 | 3 | 4 |
| `qualify-catalog.mjs` | 28 | 17 | 4 | 13 | 3 | 2 |
| `governed-qualify.mjs` | 15 | 50 | 2 | 16 | 1 | 0 |
| `governed-sync.mjs` | 22 | 21 | 7 | 14 | 3 | 0 |
| `governed-audit-test.mjs` | 5 | 0 | 0 | 1 | 0 | 1 |
| Total | 372 | 155 | 30 | 121 | 41 | 18 |

The three thin runners (`qualify-notebooks.mjs`, `qualify-environments.mjs`, `qualify-projects.mjs`) add one context-level `route` and one failure-report CSS locator each (`.notebook-view`, `.notice:visible`).

`getByTestId` is never used. One `data-testid` exists in the source (`prepared-environment`, `notebooks/environment.tsx:197`) and no script references it.

| Locator style | Representative examples | Coupling |
|---|---|---|
| Role + exact accessible name (263 `button`, 23 `alert`, 18 `heading`, 11 `table`, 9 `region`, 9 `combobox`, 8 `textbox`, 7 `tab`, 5 `link`, 5 `status`, 3 each `spinbutton` / `navigation` / `checkbox` / `article`, 2 `dialog`) | `getByRole("button", {name: "Run SQL", exact: true})`; `getByRole("button", {name: "↻ Refresh", exact: true})`; `getByRole("button", {name: "＋ New notebook", exact: true})`; `getByRole("tab", {name: "Exact numbers · main", exact: true})`; `getByRole("region", {name: "Analytical workspace"})`; `getByRole("link", {name: "Overview", exact: true})`; `getByRole("heading", {name: "Apply succeeded"})` | Exact visible button text including glyphs; composite names (`<title> · <branch>`); `aria-label` on sections and articles; element type (link vs button); heading text that embeds state |
| Result cells by generated label | `getByRole("button", {name: "note, row 1: SQL NULL", exact: true})` | Format `"<column>, row <n>: <value>"` from `workspace.tsx:89`; cells must be buttons |
| Label text | `getByLabel("Choose data file")`, `getByLabel("Column 3 type")`, `getByLabel("I approve these columns and this destination.")`, `getByLabel("Apply request key")`, governed `getByLabel("Subject ID", {exact: true})` | `aria-label` strings in the local app; `Field` label text in the governed app |
| Native control semantics | `selectOption({label: "main · running"})`, `.locator("option", {hasText: ...})` (49 `selectOption` calls); `setInputFiles` / `filechooser` (12); clicking `<summary>` text such as "Create or delete a branch" | Native `<select>`, `<option>` label format, native file inputs, `<details>/<summary>` |
| Text | `getByText("Runtime ready", {exact: true})`, `getByText("Selection is local to this console.")`, `getByText(/^Snapshot refresh: published/)`, status regex `/Epoch: ([^. ]+)/` on the kernel status line | Exact copy and sentence formats (`notebook.tsx:687`) |
| CSS classes (about 45 distinct selectors) | `.query-status strong`, `.operation-status strong`, `.import-job`, `.analytics-refresh code`, `.analytics-binding strong`, `.sql-panel > .analytics-result`, `.project-card strong`, `.environment-panel`, `.dataset-card`, `.package-asset`, `.connection-reveal code`, `.result-viewport tbody tr[aria-rowindex]`, `.command code`, `.notice:visible`, `:scope > .notice`, `.sync-status`, `dt` + `+ dd` | Class names and DOM nesting (child combinators, `strong`/`code` inside a class) |
| JupyterLab DOM | `.jp-CodeCell .cm-content` (filled directly), `.jp-OutputArea`, `.jp-MarkdownCell .cm-content`, `.supabricks-notebook` | Upstream JupyterLab/CodeMirror class names |
| Attributes | `data-query-id` on `.analytics-result`; `inert` property; `aria-rowindex` | `analytics.tsx:21`, `notebooks/editor.ts:202`, `workspace.tsx:83` |
| Raw JSON in the page | `JSON.parse(await bob.locator(".governed-result").textContent()).state`; `toHaveText(JSON.stringify(value, null, 2))` | Governed results rendered as pretty-printed JSON in `<pre class="governed-result">` |
| Native dialogs | `page.once("dialog", d => d.accept("orders.ipynb"))` (15 handlers in 3 scripts) | `window.prompt` / `window.confirm` for notebook names, kernel replacement, environment adoption, publication withdrawal |
| Request interception | `page.route("**/api/workspace")` reading `postDataJSON().action`, `.command.action`, `.command.command.action`, `.command.command.kind`; `waitForResponse` on `/auth/v1/control` | Request URL and body shape; one command per POST |
| Other page-level assertions | Storage empty; `scrollWidth <= innerWidth` at 390 x 844; `page.url() === origin + "/"`; origin changes after project creation; popup opens for "Open console in new tab"; download events | `scripts/qualify.mjs:127-130,254-259`, `scripts/project-create.mjs:105-107`, `scripts/projects.mjs:346-350` |

Overall coupling: the tests bind to current labels and structure, not to stable test ids. Roughly 80 percent of lookups are role/name, label or text matches against exact strings; the rest are CSS class and DOM-shape selectors. Backend-facing assertions (raw API calls, CLI cross-checks, route interception) are independent of markup.

## Gaps and risks for a rebuild

- The nonce meta element is injected by the host, not present in `index.html`; a rebuild that restructures the HTML shell or the load order in `main.tsx:10-20` changes when `typestyle` and CodeMirror receive it.
- `vite.config.ts` has no dev proxy and the API requires the platform binary's session cookie and launch token; there is no mock backend in the repository other than the route-level mock inside `scripts/governed-audit-test.mjs`.
- `src/ui/tokens.css` and the IBM Plex fonts are not in the current bundle. Importing them adds font files to `dist/`, which `console.json` will inventory automatically, and `src/ui/README.md:19-21` requires the OFL licence in shipped notices.
- Tests assert `localStorage` and `sessionStorage` are empty after first load and after ordinary use; today storage is written only for in-flight request recovery. Persisting UI preferences in web storage would fail `scripts/qualify.mjs:128-130`, `scripts/workspace.mjs:443-445`, `scripts/governed-qualify.mjs:100-102`.
- Tests fail on any request to a host other than `127.0.0.1` and on any CSP console error; remote fonts, icons or analytics cannot be loaded.
- Views are hidden, not unmounted, and unsaved SQL, notebook and package state is expected to survive navigation (`scripts/projects.mjs:101-106,375-377`). The governed app does the opposite and remounts on every tab switch (`governed.tsx:278`).
- Pollers in hidden views keep running. The Analytics panel text and `scripts/analytics.mjs:351-388` describe a browser heartbeat that keeps analytical sessions alive, but the client has no dedicated heartbeat request; which polled request the server counts is not determinable from this repository. Reducing background polling could change session lifetime.
- No request is retried automatically anywhere; every write has a feature-specific recovery path (table in Request conventions) and each has a dedicated lost-reply test that intercepts the request by body shape.
- JSON command bodies are size-limited by the server (413 observed at about 61 KB); package bytes are hex-encoded into chunks sized by the server, and import files use a separate streaming route.
- The local default request timeout (10 s) is tied to a server-side 8 s bound (`api.ts:63-65`); project commands use 130 s.
- Notebook naming, kernel replacement, environment adoption and publication withdrawal use `window.prompt` / `window.confirm`; replacing them with in-page dialogs changes 15 test dialog handlers.
- The project `list` action is read as `projects[]` in one place and `imports[]` in another (`new-project.tsx:54-57`, `projects.tsx:120-124`).
- `scripts/project-create.mjs:57,208,247,264` call a workspace action `notebook_files` that the UI never sends; the UI uses `/api/notebooks/contents`.
- Declared but unused client surface: notebook `status`, environment `status`, apply `installed`, sync `get`, `capabilities.sync_event_triggers`, `runtime.engine_enabled`, `Branch.observed_revision`.
- `workspace.tsx:493` shows a hard-coded "POSTGRESQL 17" while the overview page reads `runtime.postgres_major`.
- On the home console with no projects, `NewProject` renders twice (nav and empty state); tests select `.first()` (`scripts/project-create.mjs:64-67`). The empty-state instance is not gated by `project_creation`.
- `Workspace` checks `capabilities.sql` after its hooks, so with `sql: false` it still issues `saved_list` and runs its timers (`workspace.tsx:227-229,474`).
- The governed client is untyped and renders most responses as raw JSON that tests parse; governed errors display with an "Error: " prefix from `String(e)`.
- The governed execution poller keeps running after an execution finishes; it stops only on a poll error or when the tab remounts (`governed.tsx:426-456`).
- `scripts/manifest.mjs` shells out to `git`; the build fails outside a git checkout. `npm test` fails without a platform binary.
- This repository's CI does not run any real-binary qualification; breakage in those scripts surfaces only in the platform repository's pipeline.
- Scripts are not type-checked (`tsconfig.json` includes only `src`); CI only runs `node --check` on them.
