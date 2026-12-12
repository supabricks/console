# Database: list, detail and branches

This chapter covers the PostgreSQL side of the console: the database list with its provisioning dialog, the database detail page with its nine URL-addressable tabs, and the branch list with its fork graph. All pages are padded (rendered inside the shell's `mx-auto w-full max-w-[1240px] px-8 py-7` container, `App.tsx:368`); none is full-bleed. Everything is synthetic: data comes from `prototype/src/lib/data.ts` through the React context store (`prototype/src/lib/store.tsx`), and every mutation is local state, a store update, a toast or a timer.

Conventions used below:

- Routes are HashRouter routes (the browser URL is `#/databases/app`).
- "Current database" is `store.db` (default `db_app`, name `app`); "branch in use" is `store.branchName` (default `main`). `setDbId` always resets the branch in use to `main` (`store.tsx:84`).
- `BackingTag` renders nothing unless the shell's backing toggle (`store.showBacking`, persisted in `localStorage` key `sb-backing`) is on and the feature's status is `api` or `new`. Full tags read "API only" or "Needs backend"; `compact` tags read "i" or "!". Screenshots taken with the toggle off show no tags.
- "Now" is hard-coded and not consistent: new databases and branches are stamped `2026-10-09` / `2026-10-09 14:05`, chart axes end at `14:05` on `Oct 9`, but the Backups tab uses `Oct 10, 14:05` UTC.

## Databases list

- **Route:** `/databases` (example: `/databases`)
- **Screenshot:** ![Databases list](../screenshots/databases.png)
- **Source:** `prototype/src/pages/Databases.tsx` (`Databases`, default export; also exports `SizePicker`)
- **Screen IDs:** DB-01, DB-02 (DB-02a, DB-02b), DB-06a (row suspend/resume), DB-06c (auto-suspend field in the dialog)
- **Purpose:** See every PostgreSQL database in the project with its state and size, jump into one, suspend or resume it, and provision a new one.

### Structure

- Padded page.
- `PageHeader`
  - Title "Databases"
  - Description "PostgreSQL databases in this project. Each has a main branch and any number of child branches."
  - Action: primary button "New database" (Plus icon)
- Toolbar row (flex, left aligned)
  - Search input, 256 px wide (`w-64`), Search icon inside on the left, placeholder "Filter databases"
  - Count text "`{shown}` of `{total}`"
- Card (`rounded-lg border bg-card`) holding one `Table`
  - Columns, in order: "Name", "Status", "Version", "Compute", "Branches" (right aligned), "Storage" (right aligned), "Connections" (right aligned), "Last active", unnamed actions column (`w-24`)
  - Cells per row
    - Name: link to `/databases/{name}` (also calls `setDbId`)
    - Status: `StatusBadge` of `state`
    - Version: "PostgreSQL `{pg}`"
    - Compute: "`{vcpu}` vCPU, `{memGb}` GB" looked up from `SIZES`
    - Branches: count of `store.branches` with `db === id`
    - Storage: `fmtMb(storageMb)`
    - Connections: `connections`
    - Last active: `lastActive` string
    - Actions: ghost icon button (Cable icon, aria-label "Connect to `{name}`") and a ghost icon button (MoreHorizontal, aria-label "Actions for `{name}`") opening a dropdown menu
- "New database" dialog (`ProvisionDialog`, `sm:max-w-2xl`), see Interactions.

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader` | shared (`components/common.tsx`) | Title, description, "New database" action |
| `StatusBadge` | shared (`components/common.tsx`) | Database state in the Status column |
| `BackingTag` | shared (`components/common.tsx`) | Labels inside the provision dialog (DB-02b twice, DB-06c) |
| Button, Input, Label, Table, DropdownMenu, Dialog, RadioGroup, Select | ui | Toolbar, table, row menu, provision dialog |
| `SizePicker` | local (`SizePicker`, exported; reused by `DatabaseOps.tsx`) | Five radio cards, one per compute size |
| `ProvisionDialog` | local (`ProvisionDialog`) | New database form |
| Filter input with leading icon | inline (proposed `SearchInput`) | "Filter databases" |
| Filter + count toolbar | inline (proposed `ListToolbar`) | Row above the table |
| Row actions menu trigger | inline (proposed `RowActionsMenu`) | MoreHorizontal ghost button + dropdown |
| Label + control + hint stack (`grid gap-1.5`) | inline (proposed `FormField`) | Every field in the dialog |

### Interactions and states

- Filter: `d.name.includes(q.toLowerCase())`, live on each keystroke. No empty state: zero matches leaves an empty table body and "0 of 3".
- No sorting, no pagination, no row selection.
- Name link and the Cable button both call `setDbId` first; Cable navigates to `/databases/{name}/connect`.
- Row menu items
  - "Suspend" (Pause icon) when `state === 'running'`, otherwise "Resume" (Play icon). Toggles `state` between `running` and `suspended`, sets `connections` to 0 either way, toast "`{name}` suspended" / "`{name}` resumed". A `provisioning` database shows "Resume".
  - "Resize compute": navigates to `/databases/{name}/compute`
  - "View branches": `setDbId` then `/branches`
  - separator
  - "Delete…" (destructive style): navigates to `/databases/{name}/settings`; it does not delete here.
- "New database" dialog
  - Title "New database"; description "A PostgreSQL database with its own main branch. You can branch it, resize it and suspend it later."
  - Row 1, two columns
    - "Name": text input, placeholder "inventory". Valid when it matches `^[a-z][a-z0-9_-]{0,62}$`. Hint "Lowercase letters, digits, hyphens and underscores."; when the name is taken the hint is replaced by the error "A database with this name exists." `aria-invalid` is set for invalid or taken names.
    - "PostgreSQL version" (tag DB-02b): select with "PostgreSQL 17.8" and a disabled "PostgreSQL 16 (not bundled)". Uncontrolled; the choice is not read.
  - Row 2: "Compute size" (tag DB-02b): `SizePicker`, 5 cards in one row. Each card: size label, "`{vcpu}` vCPU", "`{memGb}` GB RAM", "`{maxConn}` conns". Selected card gets a primary border and tint. Default "Small".
  - Row 3, two columns
    - "Suspend when idle" (tag DB-06c): "After 5 minutes" (default), "After 30 minutes", "After 1 hour", "Never (always on)". Hint "A suspended database wakes on the next connection."
    - "Start with": "An empty database" (default), "Import a file after creation", "Restore from a backup bundle". The value is stored in state but never used.
  - Footer: "Cancel", "Create database" (disabled until the name is valid and not taken).
  - On create (all simulated): appends a database (`pg '17.8'`, `state 'provisioning'`, `storageMb 32`, `connections 0`, `created '2026-10-09'`, `lastActive 'now'`, `port 54320 + count + 1`) and a `main` branch for it; closes the dialog; shows loading toast "Provisioning `{name}`…"; after a 2200 ms `setTimeout` flips the state to `running` and replaces the toast with success "Database `{name}` is ready" with an "Open" action that navigates to `/databases/{name}/connect`.
  - Only the name field is reset after create; size and suspend selections persist for the next open.

### Data

- `store.databases: Database[]`, `store.setDatabases`, `store.branches`, `store.setBranches`, `store.setDbId`.
- `Database`: `id: string`, `name: string`, `pg: string`, `state: 'running' | 'suspended' | 'provisioning'`, `size: string` (a `SIZES` id), `autosuspendMin: number` (0 = never), `storageMb: number`, `connections: number`, `created: string` (date), `lastActive: string` (free text), `port: number`.
- Seed databases: `app` (running, Small, 4310 MB, 7 connections), `billing` (running, Medium, 18240 MB, 23 connections, never suspends), `scratch` (suspended, Extra small, 212 MB).
- `SIZES: ComputeSize[]`: `id`, `label`, `vcpu`, `memGb`, `maxConn`. Five entries: `xs` Extra small 0.25/1/64, `s` Small 0.5/2/128, `m` Medium 1/4/256, `l` Large 2/8/512, `xl` Extra large 4/16/1024.
- `fmtMb(mb)`: "x.x GB" at 1024 MB and above, otherwise "n MB".
- Hard-coded in JSX: the PostgreSQL version options, the suspend options, the "Start with" options, all values of a newly created database and branch except name, size and auto-suspend.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Database list | DB-01 | live | - | Untagged. Root databases are listed today as branches with no parent. |
| Provision database (name) | DB-02a | live | - | Untagged. `database create NAME`. |
| Provision with compute size, auto-suspend and Postgres version | DB-02b | new | 244, 245 | Tagged on "PostgreSQL version" and "Compute size". |
| Auto-suspend timeout | DB-06c | new | 245 | Tagged on "Suspend when idle" in the dialog. |
| Suspend and resume compute | DB-06a | live | - | Untagged. Row menu "Suspend" / "Resume". |
| Storage used and connection count | DB-03 | new | 246 | Untagged here, but the Storage and Connections columns need the same data. |
| Scale compute up or down | DB-06b | new | 244 | Untagged here. The Compute column and "Resize compute" depend on it. |

## Database detail frame

- **Route:** `/databases/:dbName` and `/databases/:dbName/:tab` (example: `/databases/app`)
- **Screenshot:** ![Database detail frame](../screenshots/databases-app.png)
- **Source:** `prototype/src/pages/DatabaseDetail.tsx` (`DatabaseDetail`, default export)
- **Screen IDs:** DB-03 to DB-11 (container), DB-06a (header suspend/resume)
- **Purpose:** Identify the open database, show its run state and key facts, and switch between its nine tabs; each tab is a URL segment.

### Structure

- Padded page.
- Header block (flex, wraps; left block and right actions)
  - Left
    - `h1` with `db.name` (same type classes as `PageHeader`: `text-[1.6rem] font-semibold tracking-tight`) followed by `StatusBadge` of `db.state`
    - Inline definition list (wrapping flex row, 13 px), five label/value pairs:
      - "Engine": "PostgreSQL `{pg}`"
      - "Compute": "`{size.label}`, `{vcpu}` vCPU, `{memGb}` GB"
      - "Idle suspend": "After `{autosuspendMin}` min" or "Never"
      - "Created": `db.created`
      - "Runs": "On this device" (hard-coded)
  - Right
    - Outline button "Suspend" (Pause icon) or "Resume" (Play icon)
    - Primary button "Open SQL editor" (Code2 icon)
- Tab bar: `Tabs` with `TabsList variant="line"`, full width, bottom border, left aligned. Triggers in order: "Overview", "Connect", "API keys", "Compute", "Observability", "Roles", "Extensions", "Backups", "Settings". The active trigger has a primary-colour underline (`index.css:226`).
- One `TabsContent` per tab; only the active tab's body is mounted.

Tab id to component map:

| URL segment | Label | Component | File |
|---|---|---|---|
| `overview` (or none) | Overview | `Overview` (not exported) | `DatabaseDetail.tsx` |
| `connect` | Connect | `Connect` (not exported) | `DatabaseDetail.tsx` |
| `keys` | API keys | `ApiKeys` (not exported) | `DatabaseDetail.tsx` |
| `compute` | Compute | `Compute` | `DatabaseOps.tsx` |
| `observability` | Observability | `Observability` | `DatabaseOps.tsx` |
| `roles` | Roles | `Roles` | `DatabaseAdmin.tsx` |
| `extensions` | Extensions | `Extensions` | `DatabaseAdmin.tsx` |
| `backups` | Backups | `Backups` | `DatabaseBackups.tsx` |
| `settings` | Settings | `Settings` | `DatabaseAdmin.tsx` |

### Components

| Component | Kind | Used for |
|---|---|---|
| `StatusBadge` | shared (`components/common.tsx`) | Database state next to the title |
| Button, Tabs (`TabsList variant="line"`, `TabsTrigger`, `TabsContent`) | ui | Header actions, tab bar |
| Title + status + meta list + actions | inline (proposed `DetailHeader`) | Header block; repeats `PageHeader` heading classes by hand |
| URL-driven line tabs | inline (proposed `RouteTabs`) | Tab bar whose value comes from the route |
| Suspend/Resume button | inline (proposed `RunStateToggle`) | Header action; same toggle appears on the list, the Compute tab and Branches |

### Interactions and states

- Tab selection: `const { dbName, tab = 'overview' } = useParams()`. `Tabs value={tab}`; clicking a trigger calls `nav('/databases/{db.name}/{t}')`. There is no in-memory tab state.
- An unknown tab segment (for example `/databases/app/foo`) renders the header and tab bar with no trigger selected and an empty body; there is no redirect.
- Database resolution: looks up `databases.find(d => d.name === dbName)`.
  - Not found: `<Navigate to="/databases" replace />`.
  - Found but not the store's current database: an effect calls `setDbId(target.id)` and the component returns `null` for that render (a blank frame, no loading state). This unmounts the tabs, so all tab-local state resets when the database changes.
- Tab-local state (added roles, toggled extensions, backups list, restore history, cancelled queries, unsaved selections) is lost whenever the user switches tabs, because inactive `TabsContent` is unmounted.
- "Suspend" / "Resume": toggles `state`; sets `connections` to 0 on suspend and to 1 on resume; toast "`{name}` suspended" / "`{name}` resumed". Disabled while `state === 'provisioning'` (during a simulated resize or provisioning).
- "Open SQL editor": navigates to `/sql`.
- The tab list is duplicated: `TABS` in `DatabaseDetail.tsx:23` and `DB_TABS` in `App.tsx:107` (used for the breadcrumb's last crumb and command palette entries). The shell sidebar links only "Overview" and "Backups" directly; the other tabs are reached from the tab bar or the command palette. The top-bar database switcher keeps the current tab segment when switching databases.

### Data

- `store.databases`, `store.db`, `store.setDbId`, `store.setDatabases`; `SIZES`.
- Hard-coded in JSX: the "Runs: On this device" pair; `connections: 1` after resume.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Suspend and resume compute | DB-06a | live | - | Untagged. Header button. `branch suspend / resume`. |
| Scale compute up or down | DB-06b | new | 244 | Untagged here. The "Compute" fact in the header needs a compute size. |
| Auto-suspend timeout | DB-06c | new | 245 | Untagged here. The "Idle suspend" fact needs a configurable timeout. |

## Database detail: Overview

- **Route:** `/databases/:dbName` or `/databases/:dbName/overview` (example: `/databases/app/overview`)
- **Screenshot:** ![Database detail: Overview](../screenshots/databases-app-overview.png)
- **Source:** `prototype/src/pages/DatabaseDetail.tsx` (`Overview`, local)
- **Screen IDs:** DB-03, DB-04a (connection string), DB-07 (CPU and QPS tiles), BR-01 (branch mini graph)
- **Purpose:** Copy the connection string for the branch in use and see at a glance load, storage, the branch tree and recent activity.

### Structure

- Vertical stack, `gap-8`.
- 1. Connection string card (`rounded-lg border bg-card`)
  - Top row: Cable icon (oltp colour), monospace URI truncated to one line, ghost icon button (Eye / EyeOff, aria-label "Show password" / "Hide password"), small primary button "Copy" (Copy icon)
  - Footer strip (top border, muted background): "Connects to branch `{branchName}` as `app_owner`", and right-aligned text link "psql, JDBC and driver snippets"
- 2. Stat strip: 2 columns, 4 at `lg`. Four `Stat` tiles, each with a 24-point sparkline:
  - "CPU": "34%" (or "0%" when not running); sub "`{vcpu}` vCPU, `{size label lower-case}` compute"; compact tag DB-07
  - "Connections": `db.connections`; sub "of `{maxConn}` allowed"; compact tag DB-03
  - "Queries per second": "259" (or "0"); sub "p95 latency 19.9 ms"; compact tag DB-07
  - "Storage": `fmtMb(db.storageMb)`; sub "shared across branches"; sparkline in `var(--chart-3)`; compact tag DB-03
- 3. Two-column grid at `lg` (3fr / 2fr)
  - Left: `Section` "Branches" (flush), action ghost button "Manage branches"
    - One 36 px row per branch in tree order: name (monospace, 230 px column, indented 14 px per depth), a flexible spacer, `StatusBadge` (112 px column). The row of the branch in use has an accent background.
    - `BranchLanes` SVG (250 px wide, row height 36) absolutely positioned over the spacer at `left: 230px`; hidden below the `md` breakpoint.
  - Right: `Section` "Recent activity" (flush): list of 5 rows, each a time label (64 px column) and a message.

### Components

| Component | Kind | Used for |
|---|---|---|
| `Stat` (with built-in `Sparkline`) | shared (`components/common.tsx`) | Four metric tiles |
| `Section` | shared (`components/common.tsx`) | "Branches", "Recent activity" |
| `StatusBadge` | shared (`components/common.tsx`) | Branch state per row |
| `BackingTag` | shared (`components/common.tsx`) | Compact tags on the four tiles |
| `copy` | shared (`components/common.tsx`) | Clipboard write + toast |
| `BranchLanes`, `treeOrder`, `depthOf` | shared (`components/branch-graph.tsx`) | Fork graph and row ordering |
| Button | ui | Reveal, copy, "Manage branches" |
| Connection string bar with reveal and copy | inline (proposed `ConnectionStringBar`) | Card 1; overlaps `CopyField` with `secret` |
| Stat grid wrapper | inline (proposed `StatStrip`) | 2/4-column grid around the tiles |
| Branch rows + lane overlay | inline (proposed `BranchTree`) | Mini graph; same construction as the Branches page |
| Time + message list | inline (proposed `ActivityList`) | "Recent activity" |

### Interactions and states

- Reveal toggle: local `shown` state. Hidden state replaces the password with 12 bullet characters.
- "Copy": copies the full unmasked URI, toast "Connection string copied".
- "psql, JDBC and driver snippets": navigates to `/databases/{name}/connect`.
- "Manage branches": navigates to `/branches`.
- Not-running database: CPU shows "0%" and Queries per second "0"; sparklines and sub-texts do not change.
- Branch rows and activity rows are not clickable.
- No empty state for a database with a single branch (one row, no connectors).

### Data

- `store.db`, `store.dbBranches`, `store.branch`, `store.branchName`; `SIZES`; `series(seed, points, base, swing)` for sparklines (deterministic pseudo-random; seeds 3, 5, 7, 9; the storage series adds `i * 0.6` for an upward trend).
- URI template: `postgresql://app_owner:{PASSWORD}@127.0.0.1:{db.port}/{db.name}?options=branch%3D{branch.name}`.
- Local constants: `PASSWORD = 'npg_T4kq9WzLm2Xc'`; `ACTIVITY: [time: string, message: string][]` with 5 entries. `ACTIVITY` is the same for every database (it names `app` branches even when viewing `billing`).
- Hard-coded in JSX: "34%", "259", "p95 latency 19.9 ms", role `app_owner`, host `127.0.0.1`.
- `Branch`: `id: string`, `db: string`, `name: string`, `parent: string | null` (parent branch name), `state: 'running' | 'suspended'`, `isDefault: boolean`, `created: string` (`YYYY-MM-DD HH:mm`), `expires: string | null`, `point: string` (free text: "Root", "Head of X", a timestamp, "LSN ..."), `deltaMb: number`, `lsn: string`, `createdBy: string`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Overview: storage used and connection count | DB-03 | new | 246 | Tagged on "Connections" and "Storage". |
| Observability metrics | DB-07 | new | 247, 248 | Tagged on "CPU" and "Queries per second". |
| Connection URI | DB-04a | live | - | Untagged. `connect [BRANCH] --uri`. |
| Branch list | BR-01 | live | - | Untagged. Tree rendering is console-side. |

## Database detail: Connect

- **Route:** `/databases/:dbName/connect` (example: `/databases/app/connect`)
- **Screenshot:** ![Database detail: Connect](../screenshots/databases-app-connect.png)
- **Source:** `prototype/src/pages/DatabaseDetail.tsx` (`Connect`, local)
- **Screen IDs:** DB-04 (DB-04a, DB-04b, DB-04c, DB-04d)
- **Purpose:** Get connection details for a chosen branch and role in every common format, and reset the role's password.

### Structure

- Vertical stack, `gap-8`.
- 0. Conditional `Alert` (Pause icon) when `db.state !== 'running'`: title "This database is suspended", body "The first connection wakes it. Expect the first query to take a few seconds longer."
- 1. `Section` "Connection details", description "These credentials give full access to the selected branch. Keep them private."
  - Header actions, left to right: `BranchSelect`; role select (aria-label "Role"); switch labelled "Pooled" with tag DB-04d
  - Body (stack, `gap-3`)
    - `CopyField` "Connection string (URI)" (secret masked)
    - Two columns at `md`: `CopyField` "psql" (`psql "{uri}"`), `CopyField` "JDBC URL" (both masked)
    - Five columns at `md` (two below): `CopyField` "Host", "Port", "Database", "User", "Password" (masked)
    - Button row: outline "Reset password" (RotateCcw icon), tag DB-04c, ghost "Copy as .env"
- 2. `Section` "Connect from your code", description "Snippets use the branch and role selected above."
  - In-page `Tabs` (default pill style), triggers: "Python", "SQLAlchemy", "Node.js", "Prisma", "Go", "Java", "Rust"; each panel is one `CodeBlock` with the password masked
- 3. `Section` "Command line and agents", description "The same database from the Supabricks CLI or a coding agent."
  - Two columns at `md`: `CopyField` "Open a psql session" (`supabricks connect {branch} --uri | xargs psql`), `CopyField` "Connect a coding agent (MCP)" (`supabricks mcp --project .`)

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section` | shared (`components/common.tsx`) | Three groups |
| `BranchSelect` | shared (`components/common.tsx`) | Branch picker bound to `store.branchName` |
| `CopyField` | shared (`components/common.tsx`) | Ten labelled copyable values |
| `CodeBlock` | shared (`components/common.tsx`) | Driver snippets |
| `BackingTag` | shared (`components/common.tsx`) | DB-04d, DB-04c |
| `copy` | shared (`components/common.tsx`) | "Copy as .env" |
| Alert, Button, Select, Switch, Tabs, Dialog | ui | Suspended notice, controls, snippet tabs, reset confirmation |
| Language tabs over code blocks | inline (proposed `SnippetTabs`) | "Connect from your code" |
| Simple confirm dialog (title, description, Cancel + destructive action) | inline (proposed `ConfirmDialog`) | "Reset password" |

### Interactions and states

- `BranchSelect` changes the global branch in use; every value and snippet updates.
- Role select: lists `ROLES` with `login === true` (`app_owner`, `app_rw`, `app_readonly`); default `app_owner`. Changes the user in every value. The password is the same constant for every role.
- "Pooled" switch: adds 1000 to the port (for `app`: 54321 to 55321). Nothing else changes.
- Each `CopyField` with a secret has its own Eye / EyeOff toggle and a copy button; the copy button shows a check mark for 1200 ms and toasts "Copied to clipboard". Copy always copies the unmasked value.
- `CodeBlock`: its own reveal toggle (aria-label "Toggle password") and copy button.
- "Copy as .env": copies `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`, `DATABASE_URL` lines; toast "Copied .env block". There is no visible .env preview.
- "Reset password" opens a dialog: title "Reset password for `{role}`?", description "Every application using the current password will fail to connect until it is updated. Open connections stay open.", buttons "Cancel" and destructive "Reset password". Confirm only closes the dialog and toasts "Password reset for `{role}` (simulated)"; the password does not change.
- The suspended alert also appears while the database is `provisioning` (the condition is "not running").
- Snippet tab selection is uncontrolled local state (default "Python").

### Data

- `store.db` (`name`, `port`, `state`), `store.branch.name`; `ROLES` (`name`, `login`).
- Derived: `uri = postgresql://{role}:{PASSWORD}@127.0.0.1:{port}/{db.name}?options=branch%3D{branch}`; `jdbc = jdbc:postgresql://127.0.0.1:{port}/{db.name}?user={role}&password={PASSWORD}&options=branch%3D{branch}`.
- `snippets: Record<string, string>` built inline (7 entries). SQLAlchemy uses the `postgresql+psycopg://` scheme; Java uses the JDBC URL; Prisma shows `schema.prisma` plus `.env`.
- Hard-coded: host `127.0.0.1`, `PASSWORD`, pooled port offset 1000, the two CLI commands.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Connection URI | DB-04a | live | - | Untagged. |
| psql, JDBC, .env and driver snippets | DB-04b | live | - | Untagged. Console-side renderings of the same credentials. |
| Reset password | DB-04c | new | 250 | Tagged next to "Reset password". |
| Pooled connections | DB-04d | new | 252 | Tagged on the "Pooled" switch. |
| Roles and privileges | DB-08 | new | 251 | Untagged here; the role picker assumes more than one application role. |

## Database detail: API keys

- **Route:** `/databases/:dbName/keys` (example: `/databases/app/keys`)
- **Screenshot:** ![Database detail: API keys](../screenshots/databases-app-keys.png)
- **Source:** `prototype/src/pages/DatabaseDetail.tsx` (`ApiKeys`, local)
- **Screen IDs:** DB-05
- **Purpose:** List, create and revoke API keys, and see how to send one.

### Structure

- Vertical stack, `gap-8`.
- 1. `Section` "API keys" (flush, tag DB-05), description "Keys let services and scripts call the Supabricks API without a browser session. A key is shown once, when it is created.", action: small primary button "Create key" (Plus icon)
  - `Table` columns: "Name", "Key", "Access", "Created", "Last used", "Expires", unnamed actions column (`w-10`)
  - Cells: name with a KeyRound icon; key as `{prefix}` followed by 8 bullet characters (monospace, muted); `scope`; `created`; `lastUsed`; `expires`; ghost icon button (Trash2, aria-label "Revoke `{name}`")
- 2. `Section` "Use a key", description "Send it as a bearer token.": one `CodeBlock` with a `curl` example against `https://127.0.0.1:8443/api/v1/databases/{db.name}/sql`

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section` | shared (`components/common.tsx`) | Both groups |
| `BackingTag` | shared (`components/common.tsx`) | DB-05 on the section title |
| `CodeBlock` | shared (`components/common.tsx`) | curl example |
| `CopyField` | shared (`components/common.tsx`) | Reveal-once key in the dialog |
| Button, Table, Dialog, Input, Label, Select | ui | List and create dialog |
| Two-step create then reveal-once dialog | inline (proposed `CreateSecretDialog`) | "Create API key" then "Copy your new key" |

### Interactions and states

- "Create key" opens a dialog with two states in the same `DialogContent`
  - Step 1, title "Create API key", description "Give the key the narrowest access that works."
    - "Name": text input, placeholder "reporting-service"
    - "Access": select with "Database: `{db}` (read only)", "Database: `{db}` (read and write)" (default), "Project (manage branches)", "Project (full access)"
    - "Expires": select with "Never" (default), "In 30 days", "In 90 days", "In 1 year"
    - Footer: "Cancel", "Create key" (disabled until the name is non-blank)
  - Step 2 (after create), title "Copy your new key", description "This is the only time the full key is shown. Store it somewhere safe.", `CopyField` "API key" with the full key (not masked), footer "Done"
- Create: builds `sbk_live_` + 4 random characters + a fixed suffix, prepends a row to `store.apiKeys` (`created '2026-10-09'`, `lastUsed 'Never'`), shows step 2. No toast.
- Revoke: removes the row immediately, toast "Key `{name}` revoked". No confirmation.
- No empty state when all keys are revoked (header row only).
- No filter or sort.

### Data

- `store.apiKeys: ApiKey[]`, `store.setApiKeys`, `store.db.name`.
- `ApiKey`: `id: string`, `name: string`, `scope: string` (display text), `prefix: string` (13 characters for new keys), `created: string`, `lastUsed: string` (free text), `expires: string` ("Never" or a date).
- Seed keys: `checkout-service`, `ci-migrations`, `metabase`. Keys are global to the store, not filtered by database; seed scope strings name `app` on every database's tab.
- Hard-coded: expiry option values are fixed dates (`2026-11-08`, `2027-01-07`, `2027-10-09`); the curl body uses `"branch": "main"`; API host `https://127.0.0.1:8443`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| API keys | DB-05 | new | 249 | Tagged on the section. No key system exists today. |
| Long-lived keys with last-used time and rotation | AC-04b | new | 249 | Untagged; same platform issue, belongs to the Access chapter. |

## Database detail: Compute

- **Route:** `/databases/:dbName/compute` (example: `/databases/app/compute`)
- **Screenshot:** ![Database detail: Compute](../screenshots/databases-app-compute.png)
- **Source:** `prototype/src/pages/DatabaseOps.tsx` (`Compute`)
- **Screen IDs:** DB-06 (DB-06a, DB-06b, DB-06c), DB-07 (CPU and memory tiles)
- **Purpose:** Resize the default branch's compute with a review step, set the idle timeout, suspend or resume now, and see compute per branch.

### Structure

- Vertical stack, `gap-8`.
- 1. Stat strip (2 columns, 4 at `lg`), no sparklines
  - "Current size": size label; sub "`{vcpu}` vCPU, `{memGb}` GB RAM"
  - "CPU now": "34%"; sub "Peak 81% in the last 24 h"; tag DB-07 (full size)
  - "Memory now": "61%"; sub "`{memGb * 0.61}` of `{memGb}` GB"; tag DB-07 (full size)
  - "Connections": "`{connections}` / `{maxConn}`"; sub "Limit set by compute size"
- 2. `Section` "Compute size" (tag DB-06b), description "Applies to the default branch. Child branches start at Extra small and can be resized on their own.", action: small primary button "Review change"
  - `SizePicker` (5 radio cards)
  - When the selection differs from the current size: a line "`{current label}` -> **`{next label}`**, connections are dropped once while the compute restarts (about 5 seconds)." (ArrowRight icon)
- 3. Two-column grid at `lg`
  - `Section` "Suspend when idle" (tag DB-06c), description "A suspended compute uses no CPU or memory. Data is kept; the next connection wakes it."
    - "Idle timeout" select ("After 5 minutes", "After 30 minutes", "After 1 hour", "Never (always on)") with an outline "Save" button on the same baseline
    - Note "Typical wake time on this device: 1.8 s to first query."
  - `Section` "Run state", description "Suspend or resume the default branch's compute now."
    - Left: `StatusBadge` of `db.state` and a note ("`{n}` open connections will be closed on suspend." when running, otherwise "No compute is running for this database.")
    - Right: outline button "Suspend now" (Pause) or "Resume now" (Play)
- 4. `Section` "Compute by branch" (flush), description "Each branch has its own compute. Suspended branches cost nothing to keep."
  - `Table` columns: "Branch", "State", "Size", "CPU (last hour)" (`w-56`), "Connections" (right aligned)
  - Cells: branch name (monospace); `StatusBadge`; size label; a thin `Progress` bar with a percentage label; connection count

### Components

| Component | Kind | Used for |
|---|---|---|
| `Stat` | shared (`components/common.tsx`) | Four tiles |
| `Section` | shared (`components/common.tsx`) | Four groups |
| `StatusBadge` | shared (`components/common.tsx`) | Run state, per-branch state |
| `BackingTag` | shared (`components/common.tsx`) | DB-07 (twice), DB-06b, DB-06c |
| `SizePicker` | local to `Databases.tsx` (`SizePicker`), imported across page files | Compute size choice |
| Button, Select, Label, Progress, Table, Dialog | ui | Controls, CPU bar, review dialog |
| Progress bar + percentage label cell | inline (proposed `MeterCell`) | "CPU (last hour)" |
| Label + control + Save on one baseline | inline (proposed `InlineSaveField`) | "Idle timeout" |
| Before -> after grid in a dialog | inline (proposed `ChangeReview`) | Resize review |
| Bulleted consequences in a confirmation | inline (proposed `ConsequenceList`) | Resize review |

### Interactions and states

- `SizePicker` selection is local state initialised from `db.size`.
- "Review change" is disabled when the selection equals the current size or the database is not running. It opens the review dialog:
  - Title "Resize `{db.name}`?", description "Review what changes before applying."
  - Grid of three rows, each "label, current value, arrow, new value": "CPU" (vCPU), "Memory" (GB), "Connections" (max connections)
  - Bullets: "The compute restarts once. `{n}` open connections are dropped and must reconnect.", "No data is moved or copied. Storage is unaffected.", "In-flight transactions are rolled back."
  - Footer: "Cancel", "Resize to `{next label}`"
- Apply (simulated): closes the dialog, sets `state: 'provisioning'`, loading toast "Resizing `{name}` to `{label}`…" (toast id `resize`); after a 2000 ms `setTimeout` sets the new size and `state: 'running'` and replaces the toast with success "`{name}` is now `{label}` (`{vcpu}` vCPU, `{memGb}` GB)". While provisioning, the header status badge pulses and the header and "Run state" buttons are disabled.
- "Save" (idle timeout): disabled until the select differs from the stored value; writes `autosuspendMin`, toast "Idle timeout updated". The header "Idle suspend" fact updates.
- "Suspend now" / "Resume now": same store change as the header button (connections 0 or 1); toasts "Compute suspended" / "Compute resumed"; disabled while provisioning.
- No empty or error states.

### Data

- `store.db`, `store.setDatabases`, `store.dbBranches`; `SIZES`.
- "Compute by branch" values are fabricated per row: CPU is `[34, 12, 6, 0, 0, 58][index % 6]` for running branches and 0 otherwise; size is the database's size for the default branch and the literal "Extra small" for all others; connections are `db.connections` for the default branch, 1 for other running branches, 0 for suspended.
- Hard-coded in JSX: "34%", "Peak 81% in the last 24 h", "61%", "about 5 seconds", "1.8 s to first query".

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Suspend and resume compute | DB-06a | live | - | Untagged. "Run state" section. |
| Scale compute up or down | DB-06b | new | 244 | Tagged on "Compute size". |
| Auto-suspend timeout | DB-06c | new | 245 | Tagged on "Suspend when idle". |
| Observability metrics | DB-07 | new | 247, 248 | Tagged on "CPU now" and "Memory now"; the per-branch CPU column is untagged but needs the same data. |
| Storage used and connection count | DB-03 | new | 246 | Untagged; the "Connections" tile and column need live connection counts. |

## Database detail: Observability

- **Route:** `/databases/:dbName/observability` (example: `/databases/app/observability`)
- **Screenshot:** ![Database detail: Observability](../screenshots/databases-app-observability.png)
- **Source:** `prototype/src/pages/DatabaseOps.tsx` (`Observability`)
- **Screen IDs:** DB-07
- **Purpose:** Watch load, latency and resource use for the branch in use over a chosen time range, and inspect slow queries, running queries and locks.

### Structure

- Vertical stack, `gap-8`.
- 1. Control row: left "Metrics for branch `{branchName}`" with tag DB-07; right an outline `ToggleGroup` (single) with items "1h", "6h", "24h", "7d"
- 2. Stat strip (2 columns, 4 at `lg`), no sparklines
  - "Transactions / s": last commits value; sub "Commits, current"
  - "Query latency p95": "`{p95}` ms"; sub "p50 `{p50}` ms, p99 `{p99}` ms"
  - "Cache hit ratio": "`{hit}`%"; sub "Shared buffers and local file cache"
  - "Longest transaction": "4 m 51 s"; sub "pid 48102, idle in transaction"
- 3. Chart grid: 1 column, 2 at `lg`, 3 at `xl`, `gap-3`. Six `MetricChart` panels, each 48 points:

| Title | Headline value | Kind | Unit | Series (key, label, colour) |
|---|---|---|---|---|
| "Connections" | "`{active + idle}` open" | area | none | `active` "Active" chart-1; `idle` "Idle" chart-2 |
| "Transactions per second" | last commits | area | none | `commits` "Commits" chart-1; `rollbacks` "Rollbacks" chart-4 |
| "Query latency" | "`{p95}` ms p95" | line | " ms" | `p50` "p50" chart-2; `p95` "p95" chart-1; `p99` "p99" chart-3 |
| "CPU and memory" | "`{cpu}`% CPU" | line | "%" | `cpu` "CPU" chart-1; `mem` "Memory" chart-5 |
| "Storage" | "`{storage}` GB" | area | " GB" | `storage` "Used" chart-2 |
| "WAL generated" | "`{wal}` MB/min" | area | " MB" | `wal` "WAL" chart-3 |

- 4. `Section` "Queries", description "What the database is spending its time on." Contains in-page `Tabs` (default pill style):
  - "Slowest queries" (default): `Table` columns "Query", "Calls", "Mean", "p95", "Rows" (last four right aligned), "Share of total time" (`w-40`, `Progress` bar + percentage)
  - "Running now (`{n}`)": `Table` columns "PID", "Role", "State", "Running for", "Waiting on", "Query", unnamed actions column (ghost XCircle button, aria-label "Cancel query `{pid}`")
  - "Locks (1)": `Table` columns "Blocked", "Blocked by", "Lock", "On", "Waiting for"; one hard-coded row

### Components

| Component | Kind | Used for |
|---|---|---|
| `MetricChart`, `timeAxis` | shared (`components/charts.tsx`) | Six time-series panels and their x-axis labels |
| `Stat` | shared (`components/common.tsx`) | Four tiles |
| `Section` | shared (`components/common.tsx`) | "Queries" |
| `StatusBadge` | shared (`components/common.tsx`) | Query state (`active`, `idle in transaction`) |
| `BackingTag` | shared (`components/common.tsx`) | DB-07 in the control row |
| ToggleGroup, Tabs, Table, Progress, Button | ui | Range picker, query tabs, tables |
| Time range toggle | inline (proposed `TimeRangeToggle`) | "1h / 6h / 24h / 7d" |
| Progress bar + percentage label cell | inline (proposed `MeterCell`) | "Share of total time" |

### Interactions and states

- Range toggle: local state, default "1h"; an empty selection is ignored. It changes the x-axis labels through `timeAxis` (HH:mm labels ending at 14:05 for 1h/6h/24h; "Oct 3" to "Oct 9" for 7d). The data seed is `range.length * 7 + db.name.length`, so "1h", "6h" and "7d" produce identical values and only "24h" differs.
- Metrics do not change with the branch in use; only the caption does.
- `MetricChart` hover: custom tooltip with the x label and one row per series (swatch, label, value with unit; 2 decimals below 10, otherwise 0); dashed vertical cursor. Legends appear only on panels with more than one series. Animations are off.
- Query cells truncate with the full text in a `title` attribute.
- "Cancel query": adds the pid to local `cancelled` state, removes the row, decrements the count in the tab label, toast "Cancelled pid `{pid}`". Reset on tab switch or reload.
- The "Locks (1)" label and row do not react to cancelling pid 48102 or 47998. "Longest transaction" is static.
- No empty state when every running query has been cancelled.

### Data

- `store.db.name` (seed only), `store.branchName` (caption only).
- Chart rows are built in a `useMemo` with `series()`: each row is `{ t: string, active, idle, commits, rollbacks, p50, p95, p99, cpu, mem, hit, wal, storage: number }`; `cpu`, `mem`, `hit` are capped at 100; `storage` is `4.1 + i * 0.004`. `hit` is computed but shown only in the "Cache hit ratio" tile, not charted.
- `SLOW_QUERIES`: `{ q: string, calls: number, mean: number, p95: number, rows: number, share: number }` (5 rows).
- `ACTIVE_QUERIES`: `{ pid: number, role: string, state: string, dur: string, wait: string, q: string }` (4 rows); an empty `wait` renders "Nothing".
- Hard-coded in JSX: "4 m 51 s", "pid 48102, idle in transaction", the whole locks row ("47998, app_owner", "48102, app_rw (idle in transaction)", "Row exclusive", "public.customers, id = 1042", "00:00:00.1").

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Observability: metrics, slow and active queries, locks | DB-07 | new | 247, 248 | One tag in the control row covers the whole tab. Cancelling a query has no separate ID. |

## Database detail: Roles

- **Route:** `/databases/:dbName/roles` (example: `/databases/app/roles`)
- **Screenshot:** ![Database detail: Roles](../screenshots/databases-app-roles.png)
- **Source:** `prototype/src/pages/DatabaseAdmin.tsx` (`Roles`)
- **Screen IDs:** DB-08
- **Purpose:** See PostgreSQL roles, create one, rotate a role's password, and grant or revoke table privileges in schema public.

### Structure

- Vertical stack, `gap-8`.
- 1. `Section` "Roles" (flush, tag DB-08), description "PostgreSQL roles that can sign in to this database or own objects in it.", action: small primary button "New role" (Plus icon)
  - `Table` columns: "Role", "Can sign in", "Attributes", "Member of", "Connections" (right aligned), "Notes", unnamed actions column (`w-28`)
  - Cells: role name (monospace); "Yes" / "No"; attribute `Badge`s (secondary) or "None"; comma-joined memberships (monospace, muted) or "none"; connection count; note; ghost button "Rotate password", or a Lock icon for `cloud_admin`
- 2. `Section` "Table privileges" (flush, tag DB-08), description "Schema public. Tick a box to grant; untick to revoke."
  - `Table` columns: "Role", then "SELECT", "INSERT", "UPDATE", "DELETE" (centered, monospace)
  - One row each for `app_owner`, `app_rw`, `app_readonly`; each cell is a `Checkbox`

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section` | shared (`components/common.tsx`) | Both groups |
| `BackingTag` | shared (`components/common.tsx`) | DB-08 on both titles |
| Badge, Button, Checkbox, Table, Dialog, Input, Label, Select | ui | Lists, matrix, new-role dialog |
| Checkbox grid of role x privilege | inline (proposed `PrivilegeMatrix`) | "Table privileges" |

### Interactions and states

- "New role" opens a dialog: title "New role", description "Creates a role that can sign in, with a generated password."
  - "Role name": text input, placeholder "reporting"; valid when it matches `^[a-z_][a-z0-9_]*$`
  - "Access": select with "Read only (pg_read_all_data)" (default), "Read and write", "No privileges; grant later"
  - Footer: "Cancel", "Create role" (disabled until the name is valid). No duplicate-name check and no inline error text.
  - Create appends a row to local state (`login: true`, no attributes, memberships by access choice, `conn: 0`, note "Created just now"), closes, toast "Role `{name}` created". No password is shown.
- "Rotate password": toast "New password generated for `{role}` (simulated)" only.
- Privilege checkboxes are uncontrolled (`defaultChecked`). Toggling one only fires a toast with the statement, for example "REVOKE UPDATE ON ALL TABLES IN SCHEMA public FROM app_rw" or "GRANT ... TO ...". The `app_owner` row is disabled (all checked).
- The privilege matrix is a fixed three-role object; roles created in the dialog do not get a row, and `cloud_admin` has none.
- Roles list is component-local (`useState(ROLES)`), so new roles vanish on tab switch and do not appear in the Connect tab's role picker.

### Data

- `ROLES` (not in the store): `{ name: string, login: boolean, attrs: string[], member: string[], conn: number, note: string }`. Seed: `app_owner`, `app_rw`, `app_readonly`, `cloud_admin` (no login, "Superuser", "Managed by Supabricks").
- Local constants: `grants = ['SELECT', 'INSERT', 'UPDATE', 'DELETE']`; `matrix: Record<string, boolean[]>`.
- The same roles are shown for every database.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Roles and privileges | DB-08 | new | 251 | Tagged on both sections. Possible through SQL today. |
| Reset password | DB-04c | new | 250 | Untagged; "Rotate password" is the same missing credential rotation. |

## Database detail: Extensions

- **Route:** `/databases/:dbName/extensions` (example: `/databases/app/extensions`)
- **Screenshot:** ![Database detail: Extensions](../screenshots/databases-app-extensions.png)
- **Source:** `prototype/src/pages/DatabaseAdmin.tsx` (`Extensions`)
- **Screen IDs:** DB-09
- **Purpose:** Browse the bundled PostgreSQL extensions and enable or disable them.

### Structure

- One `Section` "Extensions" (padded body, tag DB-09), description "Extensions bundled with this installation. Enabling one runs CREATE EXTENSION on the selected branch."
  - Header action: search input, 224 px wide (`w-56`), Search icon, placeholder "Search extensions"
  - Body: grid of bordered cards, 1 column, 2 at `md`, 3 at `xl`, `gap-2`. Each card: name (monospace, medium) and version (muted) on one line, description below, and a `Switch` on the right (aria-label "Enable `{name}`")

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section` | shared (`components/common.tsx`) | Frame |
| `BackingTag` | shared (`components/common.tsx`) | DB-09 |
| Input, Switch | ui | Search, enable toggle |
| Filter input with leading icon | inline (proposed `SearchInput`) | "Search extensions" |
| Name + version + description + switch card | inline (proposed `ToggleCard`) | One per extension |

### Interactions and states

- Search matches the name or the description, case-insensitive on the description. No empty state for zero matches.
- Switch: updates local state and toasts "CREATE EXTENSION `{name}`" or "DROP EXTENSION `{name}`". No confirmation on disable.
- `locked` extensions (`neon`, `plpgsql`) have a disabled switch in the on position.
- State is component-local (lost on tab switch) and the same for every database and branch.

### Data

- `EXTENSIONS` (not in the store): `{ name: string, version: string, installed: boolean, desc: string, locked?: boolean }`, 9 entries: `neon`, `plpgsql`, `pgcrypto` (installed); `pg_stat_statements`, `vector`, `postgis`, `pg_trgm`, `uuid-ossp`, `citext` (not installed).

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Extensions | DB-09 | new | 253 | Tagged on the section. The bundle preloads only `neon`; no extension catalogue. |

## Database detail: Backups

- **Route:** `/databases/:dbName/backups` (example: `/databases/app/backups`)
- **Screenshot:** ![Database detail: Backups](../screenshots/databases-app-backups.png)
- **Source:** `prototype/src/pages/DatabaseBackups.tsx` (`Backups`)
- **Screen IDs:** DB-10 (DB-10a, DB-10b, DB-10c, DB-10d, DB-10e, DB-10g)
- **Purpose:** Restore the default branch to any minute in the history window (into a new branch or in place), and manage online backups, their schedule and the retention window.

### Structure

- Vertical stack, `gap-8`.
- 1. Stat strip (2 columns, 4 at `lg`), no sparklines
  - "Earliest restore point": start of the window ("Oct 3, 14:05" at 7 days); sub "`{days}` days of history kept"
  - "Latest restore point": "Now"; sub "History is continuous"
  - "Last backup": time of the first verified backup or "None"; sub "`{size}` GB, verified"; compact tag DB-10e
  - "Next backup": "Oct 11, `{sched.at}`" or "Not scheduled"; sub "Daily / Hourly / Weekly, keeps `{keep}`" or "Turn on a schedule below"; compact tag DB-10e
- 2. `Section` "Restore to a point in time", description "Every change is kept continuously, so you can go back to any minute in the window, not only to a backup. Choose the moment just before the mistake."
  - Timeline
    - `Slider` (aria-label "Restore point"), one step per minute across the window
    - Above the track: one small square marker per backup inside the window (oltp colour) and one thin vertical tick per event (warning colour for schema changes, destructive colour for large writes), positioned by percentage; each is a button with a `Tooltip`
    - Below the track: window start time on the left; a legend in the middle ("Backup", "Schema change", "Large write" with compact tag DB-10g); "Now" on the right
  - Selection row (top border): left "Restore `{db}` / `{default branch}` as it was at", the selected time as a large figure "`{Mon D, HH:mm}` UTC", and a consequence line; right buttons "1 min earlier", "1 min later" (outline, small) and primary "Restore" (History icon)
- 3. `Section` "Backups" (flush, tag DB-10e), description "Complete copies taken while the database stays online. They outlive the history window and can be stored away from this server.", action: outline button "Back up now" (Archive icon)
  - `Table` (header row tinted `bg-muted/50`) columns: "Taken", "Started by", "Size" (right aligned), "Contains", "Checked", "Stored at", unnamed actions column (`w-36`)
  - Cells: time; "Schedule" or "Maya Okafor"; "`{size}` GB" (blank while copying); "All `{n}` branches"; check state; storage path (monospace); ghost button "Restore" (RotateCcw) plus a MoreHorizontal menu
- 4. Two-column grid at `lg`
  - `Section` "Backup schedule" (tag DB-10e), action: `Switch` (aria-label "Scheduled backups")
    - Row 1: "How often" select ("Every hour", "Every day", "Every week, on Sunday"); "At (UTC)" time input
    - Row 2: "Keep the last" select ("7 backups", "14 backups", "30 backups", "90 backups"); "Store in" select ("A folder on this server", "Object storage (S3-compatible)")
    - Row 3: a note that depends on the destination, and an outline "Save" button
  - `Section` "History retention" (tag DB-10c), description "How far back the restore timeline and branching reach. Longer retention uses more storage."
    - "Keep history for" select ("1 day", "7 days", "14 days", "30 days") with an outline "Save" button; note "Currently storing 1.2 GB of history for `{db}`."
- 5. `Section` "Restore history" (flush, tag DB-10d), description "Every restore of this database, whether to a new branch or in place."
  - `Table` (tinted header) columns: "When", "Restored to", "How", "By", "Result" (`StatusBadge`)
- 6. Dashed-border callout: "Whole-installation recovery bundle" (tag DB-10b) with the text "To move everything to another machine, the server operator can capture one verified bundle of the whole installation from the command line. It stops every database while it runs, so it is not a substitute for the backups above."

### Components

| Component | Kind | Used for |
|---|---|---|
| `Stat` | shared (`components/common.tsx`) | Four tiles |
| `Section` | shared (`components/common.tsx`) | Five groups |
| `StatusBadge` | shared (`components/common.tsx`) | Restore result |
| `BackingTag` | shared (`components/common.tsx`) | DB-10e (four places), DB-10g, DB-10c, DB-10d (twice), DB-10b, DB-10a |
| Button, Slider, Tooltip, Table, DropdownMenu, Switch, Select, Input, Label, Dialog, RadioGroup | ui | Timeline, tables, schedule form, restore dialog |
| Slider with positioned markers and legend | inline (proposed `RestoreTimeline`) | Point-in-time picker |
| Backup check state (icon/spinner + word + percent) | inline (proposed `BackupCheckState`) | "Checked" column |
| Radio option card with icon, pill and description | inline (proposed `RadioCard`) | Restore destination |
| Typed-name confirmation field | inline (reuse of `ConfirmDelete` logic; proposed `TypedConfirmField`) | In-place restore |
| Bulleted consequences in a confirmation | inline (proposed `ConsequenceList`) | In-place restore |
| Label + control + Save on one baseline | inline (proposed `InlineSaveField`) | "Keep history for" |
| Small outline pill | inline (proposed `Pill`) | "safest" |
| Dashed informational callout | inline (proposed `Callout`) | Recovery bundle note |

### Interactions and states

- Slider: local `pos` in minutes from the window start; initial value is 6 hours before now ("Oct 10, 08:05 UTC").
- Backup marker click: moves the slider to the backup's minute. Tooltip "Backup, `{time}`". Backups in state `running` have no marker.
- Event tick click: moves the slider to one minute before the event. Tooltip: time, event label, "Click to select the minute before".
- Consequence line under the selected time: "This is the current state." at the right end; otherwise "Before: `{event}`; `{event}`." listing events after the selected time (text after ": " in each label); otherwise "No schema changes or large writes happened after this moment."
- "1 min earlier" / "1 min later": step by one minute, clamped to the window. "Restore" is disabled at the right end.
- "Restore" (timeline or table row) opens the restore dialog (`sm:max-w-xl`); a row's "Restore" first moves the slider to that backup. Row "Restore" is disabled while that backup is copying or verifying.
  - Title "Restore `{db}` to `{time}` UTC", description "Choose where the restored data goes."
  - Option 1 (default): "Into a new branch" (GitBranch icon, pill "safest", tag DB-10a), text "Nothing is replaced. Look at the old data, copy back what you need, and delete the branch when you are done." Shows "New branch name" input prefilled `restore-{mon}-{dd}-{hhmm}` (for example `restore-oct-10-0805`); error "A branch with this name already exists."
  - Option 2: "Replace `{default branch}`" (RotateCcw icon, tag DB-10d; selected style is a destructive border and tint), text "The application sees the old data at once, with the same connection string." Shows a consequence list and a field "Type `{db}` to confirm":
    - "Everything written to `{branch}` after `{time}` is removed from it."
    - "The current state is kept as branch `{branch}-before-restore-{slug of now}` for 7 days, so this can be undone."
    - "`{n}` open connections are closed. Applications reconnect on their own." (singular form for 1)
    - Only if a sync pipeline exists on the default branch: "The sync pipeline on this branch takes a new full copy. Analytical versions already published stay readable."
    - Only if the default branch has children: "Branches made from it (`a, b, c` and `n` more) are not changed."
  - Footer: "Cancel"; primary "Create restore branch" (enabled when the name is non-empty and unused) or destructive "Replace `{branch}`" (enabled when the typed text equals the database name)
  - Confirm (simulated, instant): appends a branch to the store (new-branch mode: the named branch, running, `point` = selected time; replace mode: the "before-restore" branch, suspended, expiring `2026-10-17 14:05`, `point` "Head before restore"); prepends a row to "Restore history" (by "Maya Okafor", result `succeeded`); toast "Branch `{name}` created at `{time}` UTC" or "`{db}` / `{branch}` restored to `{time}` UTC" (with description "The previous state is kept as `{kept}` for 7 days.") and a "View branches" action that navigates to `/branches`.
- "Back up now": prepends a `Manual` backup in state `running` with progress 0 and shows the toast "Backup started. The database stays available." A 500 ms `setInterval` adds 20% per tick; at 100% the row switches from "Copying `{n}`%" to "Verifying `{n}`%" and then to "Verified". The button is disabled while any backup is copying or verifying.
- "Checked" column states: "Verified" (success check icon), "Not verified" (warning colour), "Copying `{n}`%" / "Verifying `{n}`%" (spinner, info colour).
- Row menu: "Verify again" (disabled while another backup is in progress; re-runs the verifying phase), "Keep indefinitely" (toast "Backup marked to keep" with description "It is not removed when the schedule trims older backups."; no visible mark on the row), separator, "Delete" (destructive; removes the row at once, toast "Backup deleted", no confirmation).
- Schedule switch off: the form is dimmed and non-interactive; "Next backup" tile shows "Not scheduled". "At (UTC)" is disabled when "Every hour" is selected.
- Schedule fields write to state immediately: the "Next backup" tile and every "Stored at" path change before "Save" is pressed. "Save" only toasts "Backup schedule saved".
- "Store in" note: "A backup on the same server does not protect against losing the server." (local) or "Credentials for the bucket are set by the server operator." (S3).
- Retention "Save": disabled until the select differs from the applied value; changes the window length, shifts the slider so the selected moment stays the same (clamped), toast "History is now kept for `{n}` day(s)" with the description "The window grows from today; older history was already removed." when increasing. Markers outside a shorter window disappear from the timeline.
- No empty states for an empty backup list (the "Last backup" tile shows "None") or empty restore history.

### Data

- `store.db`, `store.dbBranches`, `store.setBranches`, `store.pipelines` (only to test for a pipeline on the default branch).
- Local types and constants
  - `Backup`: `{ id: string, ms: number (epoch), trigger: 'Scheduled' | 'Manual', sizeGb: number, state: 'verified' | 'unverified' | 'running' | 'verifying', progress?: number }`. `SEED`: 8 backups (daily at 02:00 from Oct 10 back to Oct 4, one manual on Oct 7 16:48, the Oct 5 one `unverified`).
  - `Restore`: `{ when: string, to: string, mode: string, by: string, result: string }`. Seed: one row ("Oct 6, 18:31", "Oct 6, 18:30", "New branch restore-oct-06", "Daniel Reyes", "succeeded").
  - `EVENTS`: `{ ms: number, label: string, tone: 'schema' | 'write' }`, 3 entries (two schema changes, one large write).
  - `NOW = Date.UTC(2026, 9, 10, 14, 5)`; helpers `at(ms)` ("Oct 10, 14:05") and `slug(ms)` ("oct-10-1405").
  - Schedule state: `{ on: boolean, every: 'hourly' | 'daily' | 'weekly', at: 'HH:mm', keep: '7' | '14' | '30' | '90', dest: 'local' | 's3' }`, default on / daily / 02:00 / 14 / local.
- Backups, events and restore history are identical for every database; only the names in text and paths change.
- Hard-coded in JSX: "Maya Okafor" as the manual actor, "Oct 11" in "Next backup", new manual backup size 4.31 GB, path roots `/var/backups/supabricks` and `s3://company-backups/supabricks`, "1.2 GB of history", "Contains: All `{n}` branches", new-branch LSN `0/4A2F0000`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Point-in-time restore to a new branch | DB-10a | api | - | Tagged on "Into a new branch". `branch create --at-time / --at-lsn`. |
| Backup bundles | DB-10b | api | - | Tagged on the recovery bundle callout. CLI-only; requires stopping the cell. |
| History retention window | DB-10c | new | 254 | Tagged on "History retention". |
| Restore in place, with restore history | DB-10d | new | 296 | Tagged on "Restore history" and on "Replace `{branch}`". |
| Online backups: back up now, schedule, retention, destination, verification | DB-10e | new | 296 | Tagged on "Last backup", "Next backup", "Backups", "Backup schedule". |
| Schema changes and large writes on the timeline | DB-10g | new | 296 | Tagged in the timeline legend. |
| Branch expiry | BR-02b | api | - | Untagged; the 7-day "before-restore" branch relies on branch TTL. |

## Database detail: Settings

- **Route:** `/databases/:dbName/settings` (example: `/databases/app/settings`)
- **Screenshot:** ![Database detail: Settings](../screenshots/databases-app-settings.png)
- **Source:** `prototype/src/pages/DatabaseAdmin.tsx` (`Settings`)
- **Screen IDs:** DB-11 (DB-11a, DB-11b)
- **Purpose:** Rename the database, choose its default branch, and delete it.

### Structure

- Vertical stack, `gap-8`, narrower than the page (`max-w-3xl`).
- 1. `Section` "General"
  - "Database name" (tag DB-11a): text input with an outline "Rename" button on the same baseline
  - "Default branch" (tag DB-11a): select listing every branch of the database; hint "Connections that do not name a branch go to the default branch."
- 2. `Section` "Danger zone" (no special colour on the section): left "Delete this database" with "Removes `{db}` and all `{n}` of its branches. This cannot be undone."; right destructive button "Delete database"

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section` | shared (`components/common.tsx`) | "General", "Danger zone" |
| `ConfirmDelete` | shared (`components/common.tsx`) | Typed-name delete dialog |
| `BackingTag` | shared (`components/common.tsx`) | DB-11a on both field labels |
| Button, Input, Label, Select | ui | Form controls |
| Label + control + action on one baseline | inline (proposed `InlineSaveField`) | Rename |
| Title + description + destructive button row | inline (proposed `DangerRow`) | Delete |

### Interactions and states

- "Rename": disabled when the input is empty or unchanged. No format or uniqueness validation. Updates the name in the store, replaces the URL with `/databases/{new}/settings`, toast "Database renamed".
- "Default branch": applies on selection (no Save); sets `isDefault` on the chosen branch only, toast "`{branch}` is now the default branch".
- "Delete database" opens `ConfirmDelete`: title "Delete database "`{name}`"?" (curly quotes in the source), consequence "All `{n}` branches and their data are deleted, and `{c}` open connections are closed. History and restore points for this database are removed.", field "Type `{name}` to confirm", buttons "Cancel" and destructive "Delete database" (disabled until the typed text matches).
- Confirm: navigates to `/databases`, removes the database and all its branches from the store, toast "Database `{name}` deleted". The store falls back to the first remaining database as current.

### Data

- `store.db`, `store.dbBranches`, `store.setDatabases`, `store.setBranches`.
- Pipelines, API keys and other entities that reference the deleted or renamed database are not touched.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Rename and set default branch | DB-11a | api | - | Tagged on both fields. `branch rename` and `branch default` exist. |
| Delete database | DB-11b | live | - | Untagged. `branch delete` with typed confirmation. |

## Branches

- **Route:** `/branches` (example: `/branches`)
- **Screenshot:** ![Branches](../screenshots/branches.png)
- **Source:** `prototype/src/pages/Branches.tsx` (`Branches`, default export)
- **Screen IDs:** BR-01, BR-01b, BR-02 (BR-02a, BR-02b), BR-03 (detail sheet; no entry in `backing.ts`), BR-04 (BR-04a, BR-04b), BR-05, BR-06
- **Purpose:** See the branches of the current database as a fork graph or a recent-first list, and create, inspect, compare, suspend, rename, expire, reset or delete a branch.

The route has no database segment; the page shows the store's current database (`app` on a fresh load).

### Structure

- Padded page.
- `PageHeader`
  - Title "Branches"
  - Description "Branches of **`{db.name}`**. Create one in under a second to test a migration, reproduce a bug or give an agent a safe copy."
  - Actions: outline "Compare schema" (Diff icon), primary "New branch" (GitBranchPlus icon)
- Toolbar row
  - Search input (`w-64`), placeholder "Filter branches"
  - Count text "`{n}` branches, `{m}` running" (counts the filtered rows)
  - Right aligned outline `ToggleGroup` (single): "Graph" (Network icon, value `tree`) and "Recent" (List icon, value `list`)
- Card (`rounded-lg border bg-card`, horizontal scroll, inner `min-w-[900px]`). The table is built from flex `div` rows, not a `Table`, so the SVG graph can overlay it.
  - Header row (36 px, tinted): "Branch" (300 px), graph column (260 px, captions "Forked" left and "Now" right; graph view only), "Status" (112 px), "Created from" (flexible), "Expires" (160 px), "Changed data" (144 px, right aligned, compact tag BR-01b), actions (48 px)
  - One 40 px row per branch
    - Branch: name button (monospace), indented 16 px per depth in graph view; optional outline pill "default"; optional filled primary pill "in use"; a Bot icon (title "Created by `{createdBy}`") when `createdBy` starts with "agent"
    - Graph column: empty spacer (graph view only)
    - Status: `StatusBadge`
    - Created from: `point` (muted, truncated)
    - Expires: `expires` or muted "Never"
    - Changed data: "+`{size}`" for child branches, plain size for the root
    - Actions: MoreHorizontal menu
  - The row of the branch in use has an accent background; rows highlight on hover.
  - `BranchLanes` SVG absolutely positioned at `left: 300px, top: 36px` over the graph column (graph view only).
- Caption under the card: "Each line runs from the moment a branch forked to now. A dashed fork was taken from an earlier point in time. Paused lines are suspended branches."

`BranchLanes` drawing rules (`components/branch-graph.tsx`):

- x position = rank of the branch by `created` among all branches of the database, spread evenly across the width; the right edge is "now".
- Each branch: a horizontal lane from its fork x to now, a hollow circle at the fork, and at the right end a filled dot (running) or a two-bar pause glyph (suspended). Suspended lanes are dotted.
- Lane colour: primary for the branch in use, oltp for the default branch, a 42% foreground mix for other running branches, 22% for suspended. In-use and default lanes are thicker (2.5 vs 1.75).
- Connector from the parent's lane down to the child's lane with a rounded corner and a small dot on the parent; dashed and starting further left when `point` does not begin with "Head" or "Root" (a branch taken from the past).
- A newly added branch gets the CSS class `lane-fresh`: its lane draws in over 700 ms (`index.css:222-224`; disabled under `prefers-reduced-motion`).
- The SVG is `aria-hidden` and ignores pointer events.

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader` | shared (`components/common.tsx`) | Title, description, actions |
| `StatusBadge` | shared (`components/common.tsx`) | Row status, sheet title |
| `BackingTag` | shared (`components/common.tsx`) | BR-01b, BR-02b (three places), BR-05, BR-04b |
| `ConfirmDelete` | shared (`components/common.tsx`) | Delete branch |
| `CopyField` | shared (`components/common.tsx`) | Connection string in the sheet |
| `BranchLanes`, `treeOrder`, `depthOf` | shared (`components/branch-graph.tsx`) | Fork graph, ordering, indentation |
| Button, Input, Label, ToggleGroup, DropdownMenu, Dialog, RadioGroup, Select, Sheet | ui | Toolbar, row menu, dialogs, detail sheet |
| `CreateBranch` | local (`CreateBranch`) | "New branch" dialog |
| `SchemaDiff` | local (`SchemaDiff`) | "Schema diff" dialog |
| `menu(b)` | local (render function inside `Branches`) | Row actions dropdown |
| Flex-row table with SVG overlay | inline (proposed `BranchTree`) | Main list; also on the database Overview |
| Filter input with leading icon | inline (proposed `SearchInput`) | "Filter branches" |
| Filter + count + view toggle row | inline (proposed `ListToolbar`) | Toolbar |
| Small text pills | inline (proposed `Pill`) | "default", "in use" |
| Radio option card with reveal-on-select content | inline (proposed `RadioCard`) | "Branch from" options |
| Label/value definition grid | inline (proposed `KeyValueList`) | Sheet facts |
| Event + time list | inline (proposed `ActivityList`) | "Recent operations" in the sheet |
| Rename dialog (input + Cancel/Rename) | inline (proposed `RenameDialog`) | Rename branch |

### Interactions and states

- View toggle: "Graph" orders rows with `treeOrder` (each branch followed by its descendants) and shows indentation and the graph column; "Recent" sorts by `created` descending with no indentation and no graph column. Default "Graph".
- Filter: `b.name.includes(q.toLowerCase())`. Any filter text hides the graph column and indentation even in graph view. No empty state for zero matches.
- Clicking a branch name opens the detail sheet.
- Header "Compare schema" opens the schema diff with the branch in use on the left; "New branch" opens the create dialog with the branch in use as parent.
- Row menu (width `w-52`), in order:
  - "Open in SQL editor" (Code2): sets the branch in use, navigates to `/sql`
  - "Branch from here" (GitBranchPlus): opens the create dialog with this branch as parent
  - "Compare schema…" (Diff): opens the schema diff with this branch on the left
  - "View sync pipeline" or "Sync to analytics…" (RefreshCw): navigates to `/sync/{pipelineId}` when a pipeline exists for this database and branch, otherwise to `/sync/new?branch={name}`
  - separator
  - "Suspend" (Pause) / "Resume" (Play): toggles state, toast "`{name}` suspended" / "`{name}` resumed"
  - "Rename…": opens the rename dialog
  - "Set as default" (Star): disabled on the default branch; toast "`{name}` is now the default branch"
  - "Expire in 7 days" / "Clear expiry" (Clock): sets `expires` to `2026-10-16 14:05` or `null`; toasts "Expires in 7 days" / "Expiry cleared"
  - "Reset from parent": disabled on a root branch; sets `deltaMb` to 0 and `point` to "Head of `{parent}`"; toast "`{name}` reset to the current state of `{parent}`". No confirmation.
  - separator
  - "Delete…" (destructive): disabled on the default branch; opens `ConfirmDelete`
- "New branch" dialog (`CreateBranch`, `sm:max-w-xl`)
  - Title "New branch"; description "A branch is an instant, isolated copy of a database. It shares storage with its parent until either one changes."
  - Row 1, two columns: "Parent branch" select (all branches of the database); "Branch name" input, placeholder "feature/checkout-v2", error "A branch with this name exists."
  - "Branch from": three radio cards
    - "Current data": "Everything committed on `{parent}` up to now." (default)
    - "A point in time" (tag BR-02b): "The parent as it was at a past moment, within the 7-day history window." When selected, shows a `datetime-local` input (aria-label "Timestamp (UTC)", default `2026-10-09T12:00`, min `2026-10-02T14:05`, max `2026-10-09T14:05`)
    - "A log position (LSN)" (tag BR-02b): "An exact write-ahead log position, for precise recovery." When selected, shows a monospace input (aria-label "Log position", default `0/4A3F2E18`)
  - "Delete automatically" (tag BR-02b): select "Never" (default), "After 1 day", "After 7 days", "After 30 days"
  - Footer: "Cancel", "Create branch". Enabled when the name matches `^[a-z0-9][a-z0-9/_-]{0,62}$`, is not taken, and (in LSN mode) the LSN matches `^[0-9A-F]+/[0-9A-F]+$` case-insensitively.
  - Create (instant): appends a running branch with `point` "Head of `{parent}`", "`{time}` UTC" or "LSN `{lsn}`", `created '2026-10-09 14:05'`, `deltaMb 0`, `createdBy 'you'`; toast "Branch `{name}` created from `{parent}`" with description "Ready in 0.4 s. No data was copied." and action "Use branch" (sets the branch in use). The new lane animates in.
- "Schema diff" dialog (`SchemaDiff`, `sm:max-w-2xl`)
  - Title "Schema diff" (tag BR-05); description "Structural differences between two branches. Row data is not compared."
  - Two branch selects side by side with "compared with" between them. The right side always starts as `main`.
  - Same branch on both sides: dashed box "Pick two different branches." and the footer action is disabled. This is the initial state when the dialog is opened for `main`.
  - Otherwise: summary "3 added", "1 changed", "1 removed" and a list of 5 fixed rows (sign `+` / `~` / minus sign in success / warning / destructive colour, object kind, name, detail). The list is the same for every pair.
  - Footer: "Close", "Copy as migration SQL" (toast "Migration SQL copied (simulated)"; nothing is copied).
- Rename dialog: title "Rename branch" (tag BR-04b), description "Connection strings that name this branch must be updated.", one monospace input (aria-label "New branch name"), "Cancel" and "Rename" (disabled when empty, unchanged or already used; no format check). Rename also rewrites `parent` on child branches and the branch in use if it was renamed; toast "Branch renamed".
- Delete: `ConfirmDelete` with kind "branch". Consequence "This branch has `{n}` child branch(es). They are deleted too." or "Data that exists only on this branch is deleted. The parent branch is not affected." Confirm removes the branch and its direct children only, switches the branch in use to `main` if it was removed, toast "Branch `{name}` deleted".
- Detail sheet (right side, `sm:max-w-lg`, scrolls)
  - Title: branch name (monospace) + `StatusBadge`; description "Child of `{parent}`, created by `{createdBy}`" or "Root branch, created by ..."
  - Button row (small): primary "Use this branch" (disabled when already in use; toast "Now using `{name}`"); outline "SQL editor" (sets the branch, goes to `/sql`); outline "Branch" (closes the sheet, opens the create dialog); outline "Suspend" / "Resume" (no toast here)
  - Definition grid: "Branch ID", "Created from", "Log position", "Created" (+ " UTC"), "Expires" ("... UTC" or "Never"), "Changed data" (size, plus "not shared with parent" for children), "Compute", "Children" (comma list or "None")
  - `CopyField` "Connection string" (password masked)
  - "Recent operations": bordered list with "Created" and "Compute started" (both at the created time), plus "Suspended after idle timeout" at `2026-10-09 09:10` when suspended
- Everything is instant; no timers on this page apart from the 700 ms lane animation.

### Data

- `store.db`, `store.dbBranches`, `store.setBranches`, `store.branchName`, `store.setBranchName`, `store.pipelines` (`id`, `db`, `branch` only).
- `Branch` shape as listed under Overview. Seed for `app`: `main` (default, root), `staging` (child of main), `feature/loyalty-points` (child of staging, expires), `pr-482` (suspended, created by "agent: claude-code"), `restore-oct-06` (suspended, taken from "2026-10-06 17:45 UTC", so its fork is dashed), `agent/backfill-test` (created by an agent). `billing` has `main` and `reconcile-q3`; `scratch` has `main` only.
- Local constants: `EXPIRY` (expiry option to fixed timestamp), `DIFF` (`{ kind: 'added' | 'changed' | 'removed', obj: string, name: string, detail: string }`, 5 rows), `ROW_H = 40`, `GRAPH_W = 260`.
- Hard-coded in JSX: the sheet's "Compute" value ("Small, 0.5 vCPU, 2 GB" for the default branch, "Extra small, 0.25 vCPU, 1 GB" otherwise, regardless of the database's size); the connection string role and password (`app_owner`, `npg_T4kq9WzLm2Xc`, duplicated from `DatabaseDetail.tsx`); the diff summary counts; `main` as the fallback branch after delete and as the diff's right side; the "7-day history window" text and datetime bounds (not linked to the Backups retention setting).

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Branch list | BR-01 | live | - | Untagged. Flat table today; the tree view is console-side. |
| Storage difference from parent | BR-01b | new | 246 | Tagged on the "Changed data" column header. |
| Create branch from current head | BR-02a | live | - | Untagged. `branch create NAME --from PARENT`. |
| Create branch at a time or log position, with expiry | BR-02b | api | - | Tagged on both non-head options and on "Delete automatically". |
| Suspend, resume, delete | BR-04a | live | - | Untagged. |
| Rename, set default, set expiry | BR-04b | api | - | Tagged in the rename dialog only; "Set as default" and the expiry item are untagged. |
| Schema diff between branches | BR-05 | new | 255 | Tagged in the dialog title. |
| Reset branch from parent | BR-06 | new | 256 | Untagged: "Reset from parent" carries no `BackingTag` although the status is `new`. |
| Connection URI | DB-04a | live | - | Untagged. Sheet connection string. |
| Branch detail | BR-03 | - | - | Listed in `SCREENS.md` ("Partly live"); no entry in `backing.ts`. |

## Reuse notes for this chapter

### Patterns that are not yet components

| Proposed component | Pattern | Occurs at (file:line) | Props it would need |
|---|---|---|---|
| `SearchInput` | `Input` with a leading Search icon (`relative` wrapper, icon absolutely placed, `pl-8`) | `Databases.tsx:141`, `Branches.tsx:222`, `DatabaseAdmin.tsx:96`; same markup in `Sync.tsx:38`, `Notebooks.tsx:45`, `Home.tsx:186`, `Jobs.tsx:212`, `Admin.tsx:62`, `Catalog.tsx:177`, `components/access-parts.tsx:95` | `value`, `onChange`, `placeholder`, `className` (width), `icon?` |
| `ListToolbar` | Row above a list: filter, count text, optional right slot | `Databases.tsx:140-146`, `Branches.tsx:221-228` | `filter` (SearchInput props), `summary: ReactNode`, `right?: ReactNode` |
| `SizePicker` (move to `components/`) | Compute size radio cards; defined in a page file and imported by another page | `Databases.tsx:18-32`, used at `Databases.tsx:86`, `DatabaseOps.tsx:49` | `value`, `onChange`, `sizes: ComputeSize[]`, `disabled?` |
| `RadioCard` | `label` wrapping a `RadioGroupItem` with title, description, optional icon / pill / tag, and content revealed when selected | `Branches.tsx:71-79`, `DatabaseBackups.tsx:194-201`, compact variant `Databases.tsx:22-28`; same class string in `Home.tsx:219`, `Catalog.tsx:227`, `Jobs.tsx:318-329`, `Access.tsx:96` | `value`, `title`, `description`, `icon?`, `badge?`, `tag?`, `tone?: 'default' \| 'destructive'`, `selected`, `children?` |
| `FormField` | `grid gap-1.5` stack of `Label` (with optional `BackingTag`), control, hint or error text | `Databases.tsx:66-72, 73-82, 89-101`, `Branches.tsx:50-61, 83-89`, `DatabaseDetail.tsx:260-276`, `DatabaseAdmin.tsx:65-72, 132-139`, `DatabaseBackups.tsx:156-161, 204` | `label`, `htmlFor?`, `tag?`, `hint?`, `error?`, `children` |
| `InlineSaveField` | Field and a Save/Rename button on one baseline (`flex items-end gap-3`), button disabled until dirty | `DatabaseOps.tsx:59-70`, `DatabaseAdmin.tsx:128-131`, `DatabaseBackups.tsx:167-173`; also `Settings.tsx:39` | `label`, `children` (control), `dirty`, `onSave`, `saveLabel?`, `hint?` |
| `StatStrip` | Grid wrapper around `Stat` tiles (`grid-cols-2 lg:grid-cols-4`); inconsistent gaps today (`gap-x-6` present in some, missing in Backups) | `DatabaseDetail.tsx:61`, `DatabaseOps.tsx:37`, `DatabaseOps.tsx:161`, `DatabaseBackups.tsx:81`; also 10 other page files (`Home.tsx:112`, `SyncDetail.tsx:84`, `Jobs.tsx:205`, `Usage.tsx:82`, ...) | `children`, `columns?` |
| `DetailHeader` | Resource title + `StatusBadge` + inline label/value facts + actions; copies `PageHeader` heading classes | `DatabaseDetail.tsx:307-323` (compare `common.tsx:43-56`) | `title`, `status?`, `meta: [label, value][]`, `actions` |
| `RouteTabs` | Line-style tabs whose value is a route segment; tab list duplicated in the shell | `DatabaseDetail.tsx:23-26, 324-337`, `App.tsx:107` | `tabs: { id, label }[]`, `value`, `basePath`, `children` per tab; export the tab list once |
| `RunStateToggle` | Suspend/Resume control (Pause/Play icon + label by state) with store patch and toast | `DatabaseDetail.tsx:300-303, 320`, `DatabaseOps.tsx:79-81`, `Databases.tsx:130-131, 183-185`, `Branches.tsx:196-198, 304` | `running`, `onToggle`, `disabled?`, `labels?`, `as?: 'button' \| 'menu-item'`, `size?` |
| `RowActionsMenu` | Ghost `icon-sm` MoreHorizontal trigger with aria-label + right-aligned `DropdownMenu` | `Databases.tsx:180-191`, `Branches.tsx:188-206`, `DatabaseBackups.tsx:135-143` | `label`, `items: { label, icon?, onSelect, disabled?, destructive? }[]` with separators |
| `ConnectionStringBar` + `connectionUri()` helper | Masked URI with reveal and copy; URI template and password literal repeated | `DatabaseDetail.tsx:28, 43, 48-59, 104-105`, `Branches.tsx:316`; literal also in `Welcome.tsx:25` | Helper: `{ db, branch, role, pooled? }` -> `{ uri, jdbc, host, port }`. Component: `value`, `secret`, `footer?`; or extend `CopyField` with a prominent variant |
| `SnippetTabs` | Language tabs over `CodeBlock` with a shared secret mask (listed in `SCREENS.md` as "Connection snippet block") | `DatabaseDetail.tsx:106-114, 162-167` | `snippets: Record<string, string>`, `secret?`, `defaultValue?` |
| `CreateSecretDialog` | Two-step dialog: form, then reveal-once value in a `CopyField` with "Done" | `DatabaseDetail.tsx:242-285` | `title`, `fields`, `onCreate: () => string`, `revealTitle`, `revealDescription`, `valueLabel` |
| `ConfirmDialog` | Plain confirmation: title, description, Cancel + (destructive) action | `DatabaseDetail.tsx:175-186`; structure repeated in `DatabaseOps.tsx:104-125` | `open`, `onOpenChange`, `title`, `description`, `confirmLabel`, `destructive?`, `onConfirm`, `children?` |
| `ChangeReview` | Before -> after grid (label, current, arrow, next) | `DatabaseOps.tsx:110-114`; one-line form at `DatabaseOps.tsx:51-54` | `rows: { label, from, to }[]` |
| `ConsequenceList` | Bulleted list of consequences inside a confirmation | `DatabaseOps.tsx:115-119`, `DatabaseBackups.tsx:207-213` (two different bullet stylings) | `items: ReactNode[]` |
| `TypedConfirmField` | "Type `{name}` to confirm" input; re-implemented instead of sharing `ConfirmDelete`'s field | `DatabaseBackups.tsx:214` vs `common.tsx:214-217` | `expected`, `value`, `onChange`, `id?` |
| `MeterCell` | Thin `Progress` (`h-1.5`) with a right-aligned percentage label | `DatabaseOps.tsx:96`, `DatabaseOps.tsx:189` | `value: number`, `label?`, `labelWidth?` |
| `BranchTree` | Fixed-height flex rows (name indented by `depthOf`) with `BranchLanes` overlaid at a pixel offset; row height, name width and graph width must agree between rows and SVG | `DatabaseDetail.tsx:70-79` (36 px rows, 230/250 px), `Branches.tsx:230-264` (40 px rows, 300/260 px) | `branches`, `rowHeight`, `nameWidth`, `graphWidth`, `inUse`, `fresh?`, `showGraph`, `renderName?`, `columns?: { header, width, cell }[]` |
| `Pill` | Tiny text pill (`rounded border px-1 text-[11px]`, or filled primary) | `Branches.tsx:246-247`, `DatabaseBackups.tsx:196`; also `Analytics.tsx:73` | `variant: 'outline' \| 'primary'`, `children` |
| `KeyValueList` | `dl` label/value pairs: two-column grid or inline wrapping row | `Branches.tsx:306-315` (grid), `DatabaseDetail.tsx:313-317` (inline); grid form also in `Alerts.tsx:143`, `Catalog.tsx:407`, `Analytics.tsx:106`, `Jobs.tsx:91`, `Project.tsx:134`, `Admin.tsx:100` | `items: [label, value][]`, `layout: 'grid' \| 'inline'` |
| `ActivityList` | Divided list of "when" + "what" rows | `DatabaseDetail.tsx:82-89`, `Branches.tsx:317-324` | `items: { when, what }[]`, `whenPosition?: 'left' \| 'right'` |
| `RenameDialog` | Single input + Cancel/Rename with uniqueness check | `Branches.tsx:275-289`; inline rename at `DatabaseAdmin.tsx:129-130` | `open`, `current`, `taken: (s) => boolean`, `onRename`, `title`, `description`, `tag?` |
| `PrivilegeMatrix` | Role x privilege checkbox table | `DatabaseAdmin.tsx:49-59` | `rows: string[]`, `columns: string[]`, `value`, `onToggle`, `lockedRows?` |
| `ToggleCard` | Bordered card: title + meta + description + `Switch` | `DatabaseAdmin.tsx:100-111` | `title`, `meta?`, `description`, `checked`, `onCheckedChange`, `disabled?` |
| `RestoreTimeline` | `Slider` with percentage-positioned marker buttons, tooltips and a legend | `DatabaseBackups.tsx:89-100` | `start`, `end`, `value`, `onChange`, `markers: { at, kind, label }[]`, `legend` |
| `TimeRangeToggle` | Outline single `ToggleGroup` of range presets | `DatabaseOps.tsx:157-159` | `value`, `onChange`, `options: string[]` |
| `Callout` / `DangerRow` | Dashed informational box; title + description + destructive button row | `DatabaseBackups.tsx:185-188`; `DatabaseAdmin.tsx:143-149` | `title`, `tag?`, `children`; `title`, `description`, `action` |
| Date helpers | `at(ms)` / `slug(ms)` formatting and a per-file `NOW`; other files hard-code date strings | `DatabaseBackups.tsx:21-25`; literals at `Databases.tsx:46-47`, `Branches.tsx:21, 36`, `DatabaseDetail.tsx:202`, `charts.tsx:65` | One clock source and one formatter module |

Other inconsistencies worth settling in the component library:

- Table header tint: only the two Backups tables set `bg-muted/50` on the header row (`DatabaseBackups.tsx:118, 180`); other `Section flush` tables do not.
- Destructive actions: database and branch delete use `ConfirmDelete`; revoking an API key, deleting a backup, dropping an extension, cancelling a query and "Reset from parent" act at once with no confirmation.
- Empty states: the shared `Empty` component is not used anywhere in this chapter; filtered lists and emptied tables render nothing.
- `BackingTag` sizing: Overview and Backups tiles pass `compact`; Compute tiles pass the full-size tag in the same `Stat` slot.

### Chart types used

| Type | Component | Where | Props as used |
|---|---|---|---|
| Time series, area | `MetricChart` (`components/charts.tsx`), Recharts `AreaChart` | Observability: "Connections", "Transactions per second", "Storage", "WAL generated" | `title: string`, `value: ReactNode` (headline), `data: Record<string, number \| string>[]` (48 rows, x key `t`), `series: { key, label, color }[]` (1 or 2 series, colours `var(--chart-1..5)`), `unit?` (" GB", " MB", or omitted). `kind` defaults to `'area'`. Not used in this chapter: `tag`, `height` (default 150), `target` |
| Time series, line | `MetricChart` with `kind="line"`, Recharts `LineChart` | Observability: "Query latency" (3 series), "CPU and memory" (2 series) | Same as above plus `kind="line"`, `unit=" ms"` or `"%"` |
| Sparkline | `Sparkline` inside `Stat` (`components/common.tsx`), plain SVG polyline | Overview tiles (4) | `Stat` props `spark: number[]` (24 points) and `sparkColor?` (default `var(--oltp)`; Storage uses `var(--chart-3)`). No axes, no tooltip, `aria-hidden` |
| Inline bar meter | `Progress` (shadcn) with `className="h-1.5"` + text label | Compute "CPU (last hour)", Observability "Share of total time" | `value: number` (0 to 100) |
| Branch fork graph | `BranchLanes` (`components/branch-graph.tsx`), custom SVG | Overview "Branches" section, Branches page | `rows: Branch[]` (visible order), `all: Branch[]` (for x positions), `rowH: number` (36 or 40), `width: number` (250 or 260), `inUse?: string`, `fresh?: string \| null` (Branches page only) |
| Timeline scrubber | `Slider` (shadcn) + positioned markers | Backups "Restore to a point in time" | `min=0`, `max={window minutes}`, `step=1`, `value=[pos]`; markers placed with a percentage `left` |

`MetricChart` fixed behaviour: card with title, optional tag, headline value, legend only when there is more than one series, horizontal grid lines only, x axis `dataKey="t"` with `minTickGap={40}`, y axis width 48, tick font 11 px in the muted foreground colour, custom tooltip, dashed hover cursor, monotone curves, stroke width 1.6, area fill opacity 0.1, no dots, animation off. `timeAxis(points, range)` builds the x labels for ranges `1h`, `6h`, `24h`, `7d`. No bar, pie or gauge charts appear in this chapter.
