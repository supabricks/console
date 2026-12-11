# Backend integration

[Redesign home](README.md) · [Visual design](visual-design.md) · [Components](components.md) ·
[Implementation plan](implementation-plan.md)

The prototype runs on sample data. This document says where each page gets real
data, how the console talks to the platform, and what the platform cannot do
yet. It is a summary for planning. The evidence, with `file:line` references, is
in two inventories:

- [reference/platform-api.md](reference/platform-api.md): what the platform
  serves to a browser, read from platform `main` as of 2026-10-13.
- [reference/existing-console.md](reference/existing-console.md): every call
  the current console makes, and how its tests exercise them.

## What changed since the prototype was written

The prototype marks each feature `live`, `api` or `new` in
[`prototype/src/lib/backing.ts`](../../prototype/src/lib/backing.ts) (40, 23 and
86 entries). That file is out of date in three ways that change the plan.

| Finding | Consequence |
| --- | --- |
| A REST API, `/api/v1`, was added to the platform after `backing.ts` was written: 97 routes in 13 domains (projects, operations, databases, connection, branches, SQL, saved queries, tables, roles, extensions, backups, imports, sync, analytics). Its specification was derived from this prototype. Nothing calls it yet | Most `api` entries and several `new` ones are reachable from a browser today. About a dozen pages or tabs that looked blocked are not |
| The platform plans to remove `POST /api/workspace`, the endpoint the current console uses, once the console has moved to `/api/v1` | New pages use `/api/v1` wherever a route exists. The old endpoint is used only for domains `/api/v1` does not cover yet |
| The governed console already has controls for people, groups, service accounts, roles, data and run permissions, catalog grants and the security audit | Those `api` entries are `live` in the governed profile. They need a redesign, not a backend |

[Corrections to `backing.ts`](reference/platform-api.md#corrections-to-backingts)
lists every entry that is wrong. `backing.ts` should not be used for planning
after this; the [feature map](#feature-map) below replaces it.

## Two profiles, three API surfaces

The platform serves the console in two profiles from two different HTTP
servers. The same build is served by both, and the page works out which one it
is in from its path.

| | Local profile | Governed profile |
| --- | --- | --- |
| Started by | `supabricks console` | `supabricks console --governed` |
| Page address | `http://127.0.0.1:<port>/`, one server and one port per project | `/auth/v1/console` on one server for the installation |
| Who is using it | The owner of the machine. No sign-in, no people, no roles | A signed-in person with a project role and grants |
| Session | Launch link with a single-use token, exchanged for a cookie session of up to 8 hours | OpenID Connect sign-in, cookie session of at most one hour, no refresh |
| API | `/api/v1` (REST), plus the older `/api/overview`, `/api/workspace`, `/api/notebooks/*`, `/api/upload/*` | One endpoint, `POST /auth/v1/control`, taking one command |
| Style nonce for injected `<style>` | Yes | **No** |
| Switching project | `/api/v1` serves every project from any project's console ([proved](proofs.md#04-apiv1-from-the-browser)). The older routes serve only the project the console was launched for; reaching another means opening its own console server (a new origin) through `project.reopen` | A `deployment` field on each command |

The prototype shows one console in which a signed-in person (Access,
Administration) also has every database tool. Neither profile is that console
today. The local profile has the tools and no identity. The governed profile
has identity and a narrower set of tools: PostgreSQL SQL through a `data`
command capped at 200 rows, saved sources and admitted executions, sync, data
import and export as archives, publication, and 17 read or project-level
`/api/v1` operations relayed through the `api` command. It has no notebooks
server, no kernel WebSocket and no direct database connection.

This is the largest product question in the redesign and it is listed under
[decisions needed](implementation-plan.md#decisions-needed) (D2). The plan
assumes: one shell and one set of pages; each page declares the profiles it
works in; a page that the current profile cannot serve is not shown in the
navigation.

The three surfaces differ in every convention a client cares about:

| Convention | `/api/v1` | Workspace and notebook routes | Governed control |
| --- | --- | --- | --- |
| Shape | Resources and HTTP verbs | `POST` one command tagged by `action` | `POST` one command tagged by `action` |
| CSRF header | `X-CSRF-Token` | `X-Supabricks-CSRF`, plus `X-Supabricks-Console: 1` | `X-CSRF-Token` |
| IDs | Prefixed: `db_`, `br_`, `op_`, `stmt_`, `sync_`, `ver_`, `ses_`, ... | Bare IDs; a branch is addressed as `Target {branch, revision}` | `deployment` ID plus bare IDs |
| Concurrency | `ETag` and `If-Match` (`428` if missing, `412` if stale) | `revision` in the target, `expected_revision`, `generation`, preview hashes (`409` if stale) | `expected_policy` on every change |
| Idempotency | `Idempotency-Key` header, kept 7 days | `key` field | `key` field |
| Paging | `limit` and opaque `cursor`; `{items, next_cursor}` | Per command; most lists are unpaged | `after` on audit; others unpaged |
| Errors | `application/problem+json` with a stable `code` | `{error: {code, message, hint, retryable}}` and status 400, 404, 409 or 503 | `{error: "<one sentence>"}` with 401 or 403; causes cannot be told apart |
| Long work | `202` and an `Operation` to poll | A handle per feature, polled with a status command | Per command |
| Body limit | 60,000 bytes (uploads are streamed) | 60,000 bytes; 8 MiB for notebook contents | 49,152 bytes |

## The API layer

`src/api/` is the only code that knows these differences. Features call typed
functions and never build a request.

```text
src/api/
  transport/
    local.ts        fetch to same origin; session bootstrap; both CSRF headers
    governed.ts     /auth/v1/context and /auth/v1/control; session-lost handling
    fixture.ts      in-memory backend for the component catalogue and page tests
  rest/             /api/v1 client. Types generated from the platform's OpenAPI document
  workspace/        typed commands for domains with no /api/v1 route yet
                    (notebooks, environment, catalog, project definition and apply, packages)
  control/          typed governed commands (roles, grants, directory, audit, sources, executions, data)
  problem.ts        one error type for all three surfaces
  operations.ts     submit, poll, cancel, recover. Used by useOperation
  capabilities.ts   profile, capability flags, roles; used by useProfile and useCapability
  queries/          query keys and hooks per domain (useDatabases, useBranches, ...)
```

Rules:

1. **One transport interface.** `request(surface, call)` is implemented three
   times: local, governed and fixture. In the governed profile an `/api/v1`
   call is wrapped as `{"action": "api", "call": {method, path, ...}}` on the
   control endpoint, so `rest/` is written once.
2. **Types come from the platform.** `rest/` types are generated from
   `api/openapi.yaml` at the pinned platform commit and checked in; CI fails
   when they are stale. `workspace/` starts from the types in the current
   [`src/api.ts`](https://github.com/supabricks/console/blob/current-console-final/src/api.ts), which already describe those commands.
   `control/` is new: the current governed client is untyped.
3. **One error type.** Every failure becomes an `ApiProblem {status, code,
   title, detail, hint, retryable, surface}`. `code` is the `/api/v1` code where
   there is one; workspace diagnostics and governed sentences are mapped to the
   same set as far as they can be. The [error table](#errors) maps codes to
   interface states.
4. **Reads go through a query cache** (TanStack Query, see D5): one key
   scheme, request de-duplication, cancellation on unmount, polling that stops
   when nothing is mounted to read it. The current console has about 20
   hand-written pollers, each with its own re-entrancy and staleness guards.
5. **Writes are never retried automatically.** This is the current console's
   rule and the platform is built around it. A write carries a key; when the
   reply is lost the client asks what happened with the same key (see
   [long-running operations](#long-running-operations)).
6. **Features do not hold fences.** Revisions, ETags and policy revisions
   travel with the cached resource. A mutation takes the resource it was shown
   and the API layer attaches `If-Match`, `Target.revision` or
   `expected_policy`.
7. **No request leaves the origin.** `connect-src 'self'` enforces it and the
   qualification suite asserts it.

### Session bootstrap

| Profile | Steps |
| --- | --- |
| Local | Read `#launch=<token>` and remove it from the address bar before anything else runs. `POST /api/session {token}` if there is one, else `GET /api/session`. Keep `csrf` in memory. `GET /api/overview` for the project, runtime state and capability flags. `GET /api/v1/server/version` for the version and profile. Only then start the router |
| Governed | `GET /auth/v1/context`. If not authenticated, show Sign in. Sign in asks `/auth/v1/context` again for a fresh `csrf`, then submits a plain form that posts it to `/auth/v1/login`; a signed-out page never calls `/auth/v1/context` at any other time, because each call replaces the binding a sign-in in progress depends on. The route the person asked for is kept in session storage for the trip. If authenticated, keep `csrf` and `expires_ms`, then `workspace.context` for the person and `projects` for the project list ([proof 0.9](proofs.md#09-governed-sign-in-and-the-relay)) |

The launch fragment and the router both use the URL fragment. The token is
consumed and removed first; the hash router starts afterwards. The client
also handles a launch link opened in a tab that already shows the console,
where only the fragment changes and nothing reloads
([proof 0.3](proofs.md#03-routing-with-the-launch-link)). A launch link
that also carries a route (`#launch=...&to=/sync`) is possible later and is not
needed now.

Session loss is one state in the shell, not an error on every page: a `401` (or
a local `409` version mismatch) from any call clears the query cache and shows
the signed-out screen with the right instruction for the profile ("Run
`supabricks console` to reconnect" or "Sign in again").

### Identifiers and addresses

`/api/v1` IDs are stable and prefixed; a database's ID is its first branch's
ID. The project ID in `/api/session` and `/api/overview` is the source ID as
a UUID; `/api/v1` calls the project `prj_<hex>` and carries the same source
as `source_id`. The client maps one to the other once, at start. Routes in the console use names where the prototype does
(`#/databases/app/branches`) and resolve them to IDs through the cached list.
The workspace surface addresses a branch as `{branch, revision}` taken from the
overview; `workspace/` builds that from the same cache. No page builds a target
by hand.

### Errors

| Code or condition | Interface |
| --- | --- |
| `401`, session expired | Signed-out screen (above) |
| `not_found` on the page's main resource | `NotFound` page state |
| `unavailable_in_profile`, or a missing capability | Should not be reachable: the navigation hides the page. If it is reached by URL, `Unavailable` page state naming the profile |
| `not_permitted` | `Unavailable` with "You do not have permission"; on an action, an error toast |
| `unavailable` (`503`) on tables, roles, extensions, connections or statements | The database is suspended or the engine is down. `Callout` with a Resume action, not an error page |
| `conflict`, `revision_mismatch`, `412`, stale `expected_policy` | "This changed since you opened it." Refetch, keep the person's input, let them retry |
| `precondition_required` (`428`) | A client bug. Report it as an unexpected error |
| `name_taken`, `invalid_request` with a field | Field error in the form |
| `delete_blocked` | `ConfirmDialog` shows what blocks the delete (from `deletion-impact` where it exists) |
| `capacity_exhausted`, "all four SQL workers are busy", `429` | `Callout` naming the limit, with what to close |
| `result_too_large` (`422`), row or byte limit exceeded | In the results panel: the limit and how to narrow the query. The platform fails instead of truncating |
| `idempotency_key_reused` | A client bug. Report it |
| Network failure or timeout on a read | `PageError` with Retry; background refetches fail silently and mark the data stale |
| Network failure or timeout on a write | Unknown outcome: run lost-reply recovery, never a blind retry |
| Governed `403` | One fixed sentence from the server. Show it, then refetch the policy: a stale policy revision is the common cause and the retry usually succeeds |
| Governed `401` on the control endpoint | The session has ended: by sign-out in another tab, by revocation, or because the provider's token lifetime has passed (five minutes on a default Keycloak; `expires_ms` says when). Keep the page, show "session ended", and sign in again in a small window. A relayed `/api/v1` problem is different: it arrives inside a `200` with its own status and code |

## Long-running operations

Anything that outlives a request is submitted, then polled. The prototype fakes
this with timers in about 25 places. The real console has one hook,
[`useOperation`](components.md#useoperation), over four families of handle:

| Family | Start | Status | Cancel | Find by key after a lost reply |
| --- | --- | --- | --- | --- |
| `/api/v1` operation: project apply and delete, database and branch lifecycle, backups, restore, analytical refresh | The request returns `202` with an `Operation` | `GET P/operations/{op}`; the reply carries `Retry-After` | `POST .../cancel` where the kind allows it | `GET P/operations?idempotency_key=` |
| Statement or query | `POST P/statements`, or a session query | `GET` the statement | `POST .../cancel` | The same key returns the same statement for 10 minutes |
| Feature runs: import, sync run, resync, environment change, notebook kernel, project apply, publication, package transfer | A workspace command or `/api/v1` route returning a handle | The feature's status command or route | The feature's cancel | The feature's `find {key}` or list filtered by key |
| Governed execution | `admit_execution`, then `runtime.start` | `runtime.poll`, which is also the 30 s lease heartbeat | `stop_execution` | `executions` |

`useOperation` behaviour, the same for every family:

- It creates the idempotency key when the person confirms, not when the request
  is sent, so a second click or a recovery uses the same key.
- States: `idle`, `submitting`, `running`, `succeeded`, `failed`, `cancelled`,
  `unknown`. `unknown` means the reply was lost and recovery has not answered
  yet; the interface says "Checking what happened" and does not offer the
  action again.
- Polling follows `Retry-After` when the server sends it, otherwise 1 s for the
  first 10 s and then 2 to 5 s. One poller per operation however many
  components show it.
- Progress goes to a toast keyed by the resource and to whatever page shows the
  resource. A page opened later finds the running operation through the query
  cache or the operations list, so progress survives navigation and reload.
- On completion it invalidates the queries the operation names.

Polling budget. The local server accepts 16 connections, closes each after one
request, and drops extra connections without an answer. Background polling is
therefore limited: one overview poll for runtime state, one poll per visible
list that changes on its own, one per running operation, all paused while the
tab is hidden. There is one exception: the platform closes an analytical
session opened through the workspace endpoint when it has not been polled for
120 s. Sessions opened through `/api/v1` are not tied to that heartbeat, which
is one more reason to use `/api/v1` for them.

## Availability: profile, capability, permission

`BackingTag` and the Backend status page are review aids and are not built.
Availability is decided at run time from three inputs:

| Input | Source | Example |
| --- | --- | --- |
| Profile | The page path; `GET /api/v1/server/version` | Access and Administration exist only when governed |
| Capability | `capabilities` in `/api/overview`; sync flags on governed `branches`; later, whatever `/api/v1` adds | `continuous_sync` is true only when the capture workers are installed |
| Permission | Governed only: project role, data and run grants, installation administrator | Data permissions can be changed only by the installation administrator |

A typed feature registry in `src/api/capabilities.ts` replaces `backing.ts`:
one entry per feature with the profiles it works in, the capability it needs
and the least permission. `useCapability('sync.continuous')` returns
`available`, `unavailable` (with the reason) or `hidden`. The route table uses
the same registry, so the sidebar, the command palette and the page agree.

Rules for what a person sees:

| Situation | Interface |
| --- | --- |
| The platform does not have the feature at all | Not shown. No disabled buttons, no "coming soon". The page or control is added when the backend lands |
| The installation does not have it (capability off) | Shown with a `Callout` saying what is missing, where the person can do something about it (for example, the capture workers are not installed) |
| The profile does not have it | Not shown |
| The person lacks permission | Read-only view where reading is allowed, with the action removed and one line saying who can do it. Hidden where even reading is refused |

## Feature map

Readiness of every page in the prototype against platform `main`:

- **Ready**: everything the page's core needs is served today.
- **Partly**: the page can ship with the listed parts left out.
- **Blocked**: the page has no backend. It is built when the issue is done.

"Surface" is where the page's calls go: **v1** (`/api/v1`), **ws** (workspace
and notebook routes), **gc** (governed control). Issue numbers are in
`supabricks/platform`. Each page's own chapter has the feature-level detail.

### Shell, project and installation

| Page | Readiness | Surface | Served by | Left out until the backend exists |
| --- | --- | --- | --- | --- |
| Shell | Ready | ws, v1, gc | Overview, server version, project list, governed context | Alert bell (#298); recent items in the palette (#286) |
| Sign in | Ready (governed) | gc | `/auth/v1/context`, `/auth/v1/login` | Local profile shows a "session closed" screen instead |
| Projects | Ready | v1, ws | `GET`, `POST`, `PATCH`, `DELETE /projects`, `deletion-impact`; `project.reopen` to open one | Stop a project. Delete is refused while sync or publications remain (#320) |
| First run | Partly | v1 | Create database, connection, first query | Sample tables (#315) |
| Overview | Partly | ws, v1 | Runtime state, databases, pipelines, latest versions, session capacity; activity from `GET P/operations` | Recent work (#286); service health (#318); activity for imports, sync runs and statements (#349); usage figures (#300) |
| Definition: Definition, Files | Ready | ws | `project.view` | Editing (#291); which resources changed (#289) |
| Definition: Deploy | Ready | ws | `project.apply` plan, apply, status, cancel, find | Apply history (#290); targets (#293); removing retained resources (#294) |
| Definition: Package | Ready | ws | `project` export, download, begin, chunk, verify, unpack | Table data as a separate file (command line only); fork (command line only) |
| Usage | Blocked | | Only `GET P/analytics/capacity` exists | #300, #246, #272 |
| Project settings | Ready | v1 | `PATCH P` (name, description), `DELETE P` | |
| Administration: Usage | Blocked | | | #300 |
| Administration: Server | Partly | v1 | `GET /server/version` | Verify installation, diagnostics and service health need new routes (#318 covers services) |

### Database

| Page | Readiness | Surface | Served by | Left out until the backend exists |
| --- | --- | --- | --- | --- |
| Databases list, Provision | Ready | v1 | `GET`, `POST P/databases` | Compute size, auto-suspend, version choice (#244, #245); storage size (#246) |
| Database: Overview | Partly | v1 | Database, branches, connections `{open, limit}`, operations | Storage (#246); metric sparklines (#247) |
| Database: Connect | Ready | v1 | `GET D/connection`, `POST D/credentials`, `.../reset` | Pooled connections (#252) |
| Database: API keys | Blocked | | | #249 |
| Database: Compute | Partly | v1 | `POST D/suspend`, `D/resume` | Scale and auto-suspend (#244, #245) |
| Database: Observability | Blocked | | Written on unmerged branches | #247, #248; #365 tracks the merge |
| Database: Roles | Ready | v1 | Roles routes: create, change, password, privileges per schema | |
| Database: Extensions | Ready | v1 | `GET B/extensions`, `PUT`, `DELETE` | |
| Database: Backups | Partly | v1 | Backups, schedule and keep count; restore from a backup or a past time to a **new branch** | Restore in place, restore history, destination, verification, sizes, timeline events (#296); retention window (#254) |
| Database: Settings | Ready | v1 | `PATCH D`, `POST B/default`, `DELETE D` | |
| Branches | Ready | v1 | Branch routes: create from head, time or log position; rename; expiry; default; suspend; resume; delete | Storage difference (#246); schema diff (#255); reset from parent (#256) |

### Data tools

| Page | Readiness | Surface | Served by | Left out until the backend exists |
| --- | --- | --- | --- | --- |
| Table editor | Partly | v1 | `GET B/tables`, table detail, `.../rows` with sort, filter and cursor | **All editing**: row edits (#258), create and alter table (#259); triggers, policies and DDL text (#260). It ships as a table browser first |
| SQL editor (PostgreSQL) | Ready | v1 | `POST P/statements`, status, cancel; saved queries | Several statements and run selection, plan view, history (#261) |
| Spark SQL editor | Ready | v1 | Analytical sessions and session query; version choice through `version_id` | History (#273); compute profile (#355) |
| Object explorer | Partly | v1 | Tables, views, materialized views, foreign tables; columns, indexes, constraints | Functions, sequences, types, triggers, policies (#260) |
| Imports, New import | Ready | v1 | Import sources (create, upload, inspect), imports (start, status, cancel, retry) | Append or replace (#311); from a web address or object storage (#312); into analytical tables (#313) |

### Sync, analytics, notebooks, catalog

| Page | Readiness | Surface | Served by | Left out until the backend exists |
| --- | --- | --- | --- | --- |
| Pipelines, New pipeline | Ready | v1 | Sync pipelines, `sync/sources/{branch}` | More than one incremental pipeline (#264); table choice (#265); more column types (#266) |
| Pipeline: Overview | Partly | v1 | Pipeline with capture and continuous status | Lag and throughput history (#267) |
| Pipeline: Runs | Ready | v1 | Runs, run now, cancel | |
| Pipeline: Tables | Partly | v1 | Table list from the latest version | Per-table row counts per run (#268) |
| Pipeline: Settings | Ready | v1 | `PATCH`, pause, resume, resync with review, delete | Capture budgets (command line only); reverse sync (#269) |
| Versions | Ready | v1 | Versions, pins, collect | Rows changed (#271) |
| Sessions | Ready | v1 | Sessions, capacity | Owner and tab (#272); compute profile (#355) |
| Notebooks | Ready | ws | `/api/notebooks/contents`: list, get, save, rename | Folders, upload, duplicate, delete (#275) |
| Python environment | Ready | ws | `environment` commands | |
| Notebook editor | Ready | ws | Kernel commands, ticket, WebSocket channels; the JupyterLab notebook the current console embeds | Richer outputs (#276); variable inspector and kernel metrics (#277); autosave and checkpoints (#278) |
| Catalog: Tables | Partly | ws | `catalog_metadata` list, describe | Descriptions (#280); lineage (#281); usage (#283) |
| Catalog: Publications | Ready | ws | `catalog_publication` preview, publish, status, resolve, resume, unpublish | Publish a subset (#282) |
| Catalog: Shared datasets | Ready | ws | `catalog_datasets`; `project.apply` dataset draft | |

### Jobs, alerts, access, administration

| Page | Readiness | Surface | Served by | Left out until the backend exists |
| --- | --- | --- | --- | --- |
| Jobs: list, runs, new, detail | Blocked | | | #297 |
| Alerts, Rules, Destinations, bell | Blocked | | | #298 (rules over readings also need #247, #267) |
| Access: Roles | Ready (governed) | gc | `policy`, `set_role` | Custom roles (#305) |
| Access: Data permissions | Ready (governed) | gc | `policy`, `set_data_grant` (installation administrator) | PostgreSQL under a person's own identity (#306) |
| Access: Run permissions | Ready (governed) | gc | `policy`, `set_grant` | |
| Access: Catalog grants | Ready (governed) | gc | Catalog `status`, `plan`, `apply`, `map_principal` | Row filters and column masks (#307) |
| Access: Secrets | Blocked | | | #299 |
| Access: Access log | Partly (governed) | gc | Project audit, 200 a page | Entries have no time; no search or filters (#308). Explain one person's access (#309) |
| Administration: People | Ready (governed) | gc | `directory`, `disable`, `revoke` | Email, last sign-in, invitations (#302) |
| Administration: Groups | Ready (governed) | gc | `group`, `membership` | Rename, delete, directory sync (#303) |
| Administration: Service accounts | Partly (governed) | gc | `service`, `revoke` | **Issuing a token** is command line only; long-lived keys (#249) |
| Administration: Sign-in | Blocked | | Provider settings are refused to signed-in requests by design | New commands and a decision to allow them; sessions list (#304) |
| Administration: Audit log | Partly (governed) | gc | Security audit pages with time and hash | Search and filters (#308); the identity audit is command line only; no file export |

Count: of the 54 rows above, 32 are ready, 14 can ship with parts left out,
and 8 are blocked on the platform. The blocked rows are mostly whole sections
(Jobs, Alerts, Secrets, Usage) and stand for about 14 of the prototype's 66
views.

### What the current console does that the prototype has no page for

The current governed console has work the prototype does not draw. A redesign
that drops these would remove features, and their qualification checks are
release gates.

| Current feature | Commands | Nearest prototype page |
| --- | --- | --- |
| Governed PostgreSQL SQL, run with an explicit capability (`read`, `write`, `ddl`) | `data.sql` | SQL editor, with a capability selector and the 200-row limit |
| Saved sources (SQL and notebook) with revisions | `sources`, `source`, `save_source` | Saved queries and Notebooks. A governed notebook is a stored source, not a file |
| Admitted executions: admit a source revision, start it with datasets, poll, stop | `admit_execution`, `runtime`, `executions`, `stop_execution` | Jobs "run now" and run detail are the closest shapes. There is no notebook kernel in this profile |
| Data import and export as archives; build an analytical snapshot from an export | `data.import`, `export`, `publish`; `workspace.snapshot` | Import, Versions |
| Catalog namespace per project | `workspace.namespace` | Catalog |

These need a short design pass before their pages are built (D2). The plan
schedules them with the governed pages.

## Backend work the console is waiting for

Open platform issues, ordered by how much of the prototype each unblocks. This
is input to platform planning; the console plan does not depend on any of them
for its first releases.

| Issue | Unblocks |
| --- | --- |
| #297 Jobs | Six pages: the whole Jobs section |
| #298 Alerts and notifications | Three pages and the bell |
| #300 Usage and quotas (with #246, #272) | Usage, Administration usage, figures on Overview |
| #247, #248 Metrics and query activity (written, unmerged: #365) | Observability tab, sparklines on database overview, alert rules over readings |
| #299 Secrets | Secrets page, secret pickers in Jobs and connections |
| #258, #259, #260 Row edits, reviewed DDL, introspection | Makes the table editor an editor; completes the object explorer |
| #261, #273 Statement history, several statements, plans | SQL editor history tab, plan view |
| #244, #245, #246 Compute size, auto-suspend, storage size | Compute tab, provision options, storage figures everywhere |
| #296, #254, #256, #255 Restore in place, retention window, branch reset, schema diff | Rest of Backups; branch reset and diff |
| #249 API keys | API keys tab, long-lived service keys |
| #302 to #309 Identity and access additions | Invitations, group management, sessions, custom roles, filters and time on audit, access explanation |
| #275 to #278 Notebook additions | Folders, richer outputs, inspector, autosave |
| #280 to #283 Catalog additions | Descriptions, lineage, subset publish, usage |
| #264 to #269 Sync additions | Several pipelines, table choice, types, history, counts, reverse sync |

Asks that are not filed yet, except where a row says so. Each came out of this analysis:

| Ask | Why |
| --- | --- |
| `/api/v1` routes for notebooks, environments, catalog, project definition, apply and packages (the platform plan's AP11 onward) | Until then the console keeps two clients, and `POST /api/workspace` cannot be removed |
| `/api/v1` changes in the governed profile | Governed callers get 17 operations, nearly all reads. Database, branch, role and backup changes answer `unavailable_in_profile`. The single-console picture in the prototype needs these |
| Distinguishable governed errors | A stale policy, a reused key, a busy server and a real denial return the same `403` sentence |
| Renew a governed session (filed: #378) | A session lasts as long as the provider's access token, at most an hour, and is not renewed: five minutes on a default Keycloak ([proof 0.9](proofs.md#09-governed-sign-in-and-the-relay)). The console can only sign in again |
| End the provider's session on sign-out (filed: #379) | Sign-out ends the console's session only. The next click on Sign in enters as the same person without a password |
| Do not replace a sign-in binding that is in use (filed: #380) | Every signed-out `GET /auth/v1/context` replaces the binding cookie, so a second tab breaks a sign-in in progress |
| Refuse a sign-in with a redirect to the console and a reason (filed: #381) | Today a refused sign-in is a bare text page (`Request refused.`, `Sign-in refused.`) with no way back |
| Fix the unanswered request just after the governed console starts (filed: #382) | About one first page load in six stays empty until a reload; see [proof 0.9](proofs.md#a-fault-in-the-governed-console-just-after-it-starts) |
| A style nonce on the governed page (**not needed**) | [Proof 0.2](proofs.md#02-fixes-for-01) made the prototype's stack clean in the governed profile without one. [Proof 0.6](proofs.md#06-jupyterlab-inside-the-new-shell) did the same for the JupyterLab notebook. A nonce would only remove build-time patches |
| Service health, installation verify and diagnostics as routes | Server page; Overview services block |
| Issue a service-account token from the browser, shown once | Service accounts page |
| Per-person preferences (theme, sidebar state, last project) | The local console is served on a port chosen when its server starts, so browser storage is not a dependable home for preferences, and the qualification suite requires it to stay empty (D6) |
| Capabilities for `/api/v1` in one place | Nothing advertises which `/api/v1` domains a server has. The console infers it from the version |
| A time on project audit entries | Access log |

## Constraints from the console server

These come from how the platform serves the build. Each is checked in the first
phase of the plan, before any page is written.

| Constraint | Effect on the build |
| --- | --- |
| Only `.html`, `.js`, `.css`, `.svg` and `.woff2` files may be in `dist/`; at most 256 files counting `console.json`, 5 MiB each, 20 MiB in total, at most 4 path components deep. Anything else stops the console from starting | No PNG or ICO, no source maps, no `.woff` or `.ttf` fallbacks, no JSON assets. Icons are inline SVG (lucide). The font packages must be imported so that only `.woff2` is emitted |
| The local console server answers at most 16 connections at a time and drops the rest without a reply | One browser opens at most six, so a single browser is safe. Tests that run several browsers against one console must stay under the limit ([proof 0.8](proofs.md#08-build-limits)) |
| The governed console can leave one of several simultaneous connections unanswered just after it starts | A first page load can stay empty until a reload. Test setups warm the console up first (`proofs/warm.py`), and a wait that times out logs the requests still open ([proof 0.9](proofs.md#a-fault-in-the-governed-console-just-after-it-starts)) |
| In the governed profile the browser reaches `/api/v1` only through the `api` command: at most 49,152 bytes for the whole command, and the session cookies are limited to `/auth/v1` | One client with two transports. A request body near the direct limit of 60,000 bytes does not fit through the relay |
| No fallback to `index.html`; query strings are refused outside `/api/v1` | Hash routing, as in the prototype. No `?tab=` or `?q=` state: view state goes in the fragment |
| `index.html` must contain a bare `<head>`; assets are fetched by exact root path, also from `/auth/v1/console` | Vite `base: '/'`; no attributes on `<head>` |
| `script-src 'self'`; no inline script, `eval` or WebAssembly | `next-themes` as shipped cannot be used (it writes an inline script). The theme is applied by the app's own module before first render |
| `style-src 'self' 'nonce-...'` locally and `style-src 'self'` when governed; `style` attributes in markup are blocked in both | A static Tailwind stylesheet is fine. No library may insert a `<style>` element: sonner, `react-remove-scroll` and Radix Select do, and are patched at build time ([proof 0.2](proofs.md#02-fixes-for-01)). React `style` props and constructable stylesheets go through the CSS object model and are allowed in both profiles (proved). CodeMirror and JupyterLab's typestyle are routed to constructable stylesheets the same way ([proof 0.6](proofs.md#06-jupyterlab-inside-the-new-shell)) |
| `font-src 'self'`, `img-src 'self' data:`, `connect-src 'self'` | Self-hosted fonts; no remote anything |
| A CSP violation in the browser console fails the qualification suite | It is a release blocker, not a warning |
| 16 connections; sessions 32; open project consoles 4; notebook channels 4 | Polling budget above; the project switcher explains the limit of 4 |
| Every runtime dependency needs a licence file or an entry in `licenses/index.json` | Each new dependency (Radix, Tailwind output, Recharts, sonner, lucide, cmdk, CodeMirror language packages, TanStack Query, the two fonts) is added to the inventory in the PR that adds it |

Limits a page must show or enforce (statement size, row and byte limits, import
file size, name rules, session slots, pin lifetimes and so on) are tabulated in
[reference/platform-api.md](reference/platform-api.md#limits-and-constants-the-ui-must-display-or-respect).
They live in `src/lib/limits.ts`, one constant each, so a page never hard-codes
a number.

## Developing and testing against a backend

| Mode | Backend | Used for |
| --- | --- | --- |
| Fixture transport | In-memory, deterministic, built from the prototype's sample data (`prototype/src/lib/*.ts`) reshaped to the real response types. Supports delay, failure and lost-reply injection | Component catalogue, page tests in CI, design review, offline work |
| Dev server against a real binary | A Vite plugin forwards `/api` and `/auth/v1` to a running binary and rewrites `Host` and `Origin`; `/__launch` on the dev server fetches a fresh launch link. Proved in [proof 0.5](proofs.md#05-development-loop), and signed in to a governed binary in [proof 0.9](proofs.md#09-governed-sign-in-and-the-relay): the dev page shares the binary's session, but a full-page sign-in started there ends on the binary's own page. The dev page has no content security policy | Day-to-day page work against real data |
| Built console served by the binary | The real thing, both profiles | Qualification suites, CSP checks, release |

The fixture transport is typed by the same generated types as the real client,
so a fixture that drifts from the API fails to compile.
