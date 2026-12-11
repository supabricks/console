# Shell, home and project pages

This chapter covers the application shell (sidebar, top bar, command palette, user menu) and the pages that frame a project rather than one of its engines: sign-in, the projects list, the first-run tour, the project overview, the project definition with its four tabs, usage, settings, the installation-level usage and server pages, and the prototype-only backend status page. Everything is synthetic: data comes from `prototype/src/lib/*.ts(x)` and the context store in `prototype/src/lib/store.tsx`, and every "action" is local state, a timer or a toast. Ten route-addressable pages and four tab sub-pages are documented below.

## App shell

- **Source:** `prototype/src/App.tsx` (`App`, `Shell`, `Mark`), `prototype/src/components/ui/sidebar.tsx` (stock shadcn sidebar), `prototype/src/pages/Alerts.tsx` (`AlertBell`).
- **Screen IDs:** G-01 (app shell), G-02 (command palette). Both exist only in `SCREENS.md`; `backing.ts` has no `G-*` entries. The alert bell belongs to AL-01.

### Provider and routing tree

- `HashRouter` > `StoreProvider` > `TooltipProvider delayDuration={150}` > `AccessProvider` > `AlertsProvider` > `Routes`. `Toaster position="bottom-right"` (sonner) sits beside the routes.
- Two top-level routes: `/signin` renders `SignIn` with no shell; `*` renders `Shell`, which owns a second `Routes` block for every other page.
- `/` redirects to `/overview`. `/analytics`, `/access` and `/admin` redirect to their first child. There is no catch-all inside the shell: an unknown path renders the shell with an empty main area and a breadcrumb of only `sales-analytics`.

### Regions

| Region | Element and defining classes | Contents |
|---|---|---|
| Sidebar | `<Sidebar collapsible="icon">`; width `16rem` expanded, `3rem` collapsed, `18rem` as a mobile sheet | Header, content (two possible levels), footer, `SidebarRail` |
| Sidebar header | `SidebarHeader` `gap-0 border-b p-0`; inner link `h-12 px-3.5` | `Mark` logo (`size-6`, three teal row strokes plus two amber column strokes) and wordmark `supabricks` (`text-[17px] font-semibold`); links to `/home` |
| Top bar | `<header>` `sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b bg-background px-3` | `SidebarTrigger`, breadcrumb `<nav aria-label="Breadcrumb">` (`text-[13px]`), branch switcher (database routes only), right cluster |
| Top bar right cluster | `ml-auto flex items-center gap-1.5` | Search button (`h-8 w-64`, collapses to icon only below `xl`) with text `Search or jump to` and `<kbd>` `Ctrl K`; `AlertBell` (hidden at installation level); theme toggle (`Button variant="ghost" size="icon-sm"`, `aria-label="Toggle theme"`, Sun/Moon) |
| Main, padded | `mx-auto w-full max-w-[1240px] flex-1 px-8 py-7` | Every page in this chapter |
| Main, full-bleed | `flex min-h-0 flex-1 flex-col` | Only `/tables`, `/sql`, `/explorer`, `/analytics/sql` and `/notebooks/:name` (not `/notebooks/environment`) |

### Sidebar: installation level

Shown when the first path segment is `home`, `admin` or `welcome` (`atHome`).

- Group 1: one item `Projects` (Boxes icon) to `/home`.
- Group 2, label `Administration` (`text-[11px] text-muted-foreground`): `People` `/admin/people`, `Groups` `/admin/groups`, `Service accounts` `/admin/services`, `Sign-in` `/admin/signin`, `Usage` `/admin/usage`, `Audit log` `/admin/audit`, `Server` `/admin/settings`. Active when `path === to`.

### Sidebar: project level

Shown on every other shell route (including `/backend`).

- Level 0, project block:
  - Project switcher: `SidebarMenuButton size="lg"` with border, a `size-7` dark square holding the Boxes icon, caption `Project`, name `sales-analytics` (hard-coded), `ChevronsUpDown`. Dropdown (`w-60`), label `Your projects`: `sales-analytics` (check mark, goes to `/overview`), `finance-ops` and `growth` (both go to `/home`), separator, `All projects` (`/home`).
  - `Overview` `/overview`, `Definition` `/project` (active for any `/project*`), `Usage` `/usage`, `Settings` `/settings`.
- Level 1, label `In this project`: eight collapsible sections from the `SECTIONS` constant. Each row has a toned icon, label, optional count, and a chevron that rotates 90 degrees when open.

| Section label | Icon tone | Header target | Children (label -> route) |
|---|---|---|---|
| `Database` | `text-oltp` | `/databases` | `All databases` -> `/databases`; database switcher; then under it `Overview` -> `/databases/<db>`, `Branches` -> `/branches`, `Table editor` -> `/tables`, `SQL editor` -> `/sql`, `Object explorer` -> `/explorer`, `Import data` -> `/import`, `Backups` -> `/databases/<db>/backups` |
| `Sync` | muted | `/sync` | `Pipelines` -> `/sync`, `New pipeline` -> `/sync/new` |
| `Analytics` | `text-olap` | `/analytics/sql` | `Spark SQL`, `Versions`, `Sessions` |
| `Notebooks` | `text-olap` | `/notebooks` | `All notebooks`, `Python environment` |
| `Jobs` | `text-olap` | `/jobs` | `All jobs`, `Runs`, `New job` |
| `Catalog` | `text-olap` | `/catalog` | `Tables` -> `/catalog/explorer`, `Publications`, `Shared datasets` |
| `Alerts` | muted | `/alerts` | `Alerts`, `Rules`, `Destinations`; red count pill of unseen alerts (2 with the seed data) |
| `Access` | muted | `/access/roles` | `Roles`, `Data permissions`, `Run permissions`, `Catalog grants`, `Secrets`, `Access log` |

- Expansion rule: only the section containing the current route is open; the open set resets whenever the current section changes. Clicking the current section's header toggles it; clicking any other header navigates to its target. `/databases`, `/branches`, `/tables`, `/sql`, `/explorer` and `/import` all count as the `Database` section.
- Database switcher (inside the Database section): a `h-7` trigger with a state dot (filled green when `running`, hollow otherwise), the database name and `ChevronsUpDown`. Dropdown (`w-56`), label `Work in database`, one item per database with `StatusBadge` and a check on the current one. Picking a database calls `setDbId` (which also resets the branch to `main`) and, if the route is `/databases/...`, navigates to the same tab of the new database.

### Sidebar footer

- `Backend status` item (ListChecks icon) with a `SidebarMenuBadge` showing the number of non-live entries in `BACKING` (109). Rendered only while backend tags are switched on.
- User button: `size-7` round avatar with initials `MO`, `Maya Okafor`, `Administrator` (all hard-coded). Dropdown opens upward (`side="top"`, `w-56`):
  - Label `maya.okafor@example.com`
  - `Administration` -> `/admin/people`
  - `Dark theme` / `Light theme` (toggles)
  - `Sign out` -> `/signin`
  - Separator, label `Prototype`
  - `Show backend tags` / `Hide backend tags`
  - `Backend status` -> `/backend`
  - `Show the first-run screen` -> `/welcome/new-project`

### Collapse behaviour

- Desktop: `SidebarTrigger` in the top bar, the `SidebarRail` edge strip, or Ctrl/Cmd+B toggle between expanded and an icon rail. In the rail, labels, group captions, sub-menus, the wordmark, the alert count and the footer badge are hidden; each top-level button shows its `tooltip` text instead.
- Below 768 px (`useIsMobile`) the sidebar becomes a `Sheet` opened by the trigger.
- The shadcn provider writes a `sidebar_state` cookie (7 days) on toggle, but nothing reads it: `SidebarProvider` is mounted with its default `defaultOpen = true`, so the collapsed state is lost on reload.

### Breadcrumb (trail) logic

| Route family | Breadcrumb |
|---|---|
| `/home` | `Projects` (plain text) |
| `/welcome/:name` | `Projects` (link to `/home`) > `<name>` |
| `/admin/*` | `Administration` (plain) > label of the matching `ADMIN` item |
| `/overview` | `sales-analytics` > `Overview` |
| `/project`, `/project/definition` | `sales-analytics` > `Definition` (link to `/project`) > `Resources` |
| `/project/files`, `/deploy`, `/package` | `sales-analytics` > `Definition` > `Files` / `Deploy` / `Package` |
| `/usage`, `/settings`, `/backend` | `sales-analytics` > `Usage` / `Settings` / `Backend status` |
| `/databases` | `sales-analytics` > `Database` > `All databases` |
| `/databases/:db[/:tab]` and database tools | `sales-analytics` > `Database` > database dropdown (Database icon, name, same items as the sidebar switcher plus `All databases`) > tab label from `DB_TABS` or tool label |
| `/sync/:id` | `... > Sync > Pipelines > <db> / <branch>` |
| `/jobs/:id` | `... > Jobs > All jobs > <job name>` (mono) |
| `/notebooks/:name` | `... > Notebooks > All notebooks > <file name>` |
| Other section pages | `... > <section label> > <active child label>` |

- The first crumb `sales-analytics` always links to `/overview`. Crumbs are separated by `ChevronRight` (`size-3.5 text-border`); the last crumb is `font-medium` with `aria-current="page"`.
- Branch switcher: rendered after the breadcrumb only on database routes other than the `/databases` list. Bordered trigger with GitBranch icon, caption `Branch`, the branch name in mono. Dropdown (`w-72`), label `Branches of <db>`, one item per branch (mono name, `default` marker, check on current), separator, `Manage branches` -> `/branches`.

### Command palette

- Opened by the search button or Ctrl/Cmd+K (the same shortcut closes it). `CommandDialog` title `Search`, description `Jump to a page, database or branch`, input placeholder `Search pages, databases, branches…`, empty text `Nothing matches that.`
- Groups in order:
  1. `Project`: `Overview`, `Definition`, `Usage`, `Settings`, `All projects`
  2. One group per sidebar section, headed by its label (`Database` lists `All databases` plus the five database tools; the others list their children)
  3. `Administration`: the seven admin pages
  4. Separator, then `Database <current db>`: the nine database tabs (`Overview`, `Connect`, `API keys`, `Compute`, `Observability`, `Roles`, `Extensions`, `Backups`, `Settings`)
  5. `Switch branch`: branches of the current database
  6. `Switch database`: every database (also navigates to it)
  7. Separator, then `Preferences`: `Switch to dark theme` / `Switch to light theme`, `Show backend tags` / `Hide backend tags`
- Selecting any item closes the palette first. `Backend status` and the first-run screen are not in the palette.

### Alert bell

- `AlertBell` is a ghost icon button with a red count of open alerts that are neither acknowledged nor muted. It opens a `Popover` (`w-96`): header `Needs attention` and `<n> open`, a scrollable list (title, severity, resource, opened time; each navigates to `/alerts?open=<id>`), empty text `Nothing needs attention.`, and a footer button `All alerts`.

### Keyboard shortcuts and persisted preferences

| Kind | Key | Effect |
|---|---|---|
| Shortcut | Ctrl/Cmd+K | Toggle the command palette (the hint always reads `Ctrl K`) |
| Shortcut | Ctrl/Cmd+B | Toggle the sidebar (shadcn default) |
| localStorage | `sb-theme` = `dark` / `light` | Theme; applied by toggling `dark` on `<html>` from inside `Shell`, so a cold load of `/signin` is always light |
| localStorage | `sb-backing` = `1` / `0` | Whether `BackingTag` markers and the footer `Backend status` item show (default off) |
| localStorage | `sb-pref-db`, `sb-pref-readonly`, `sb-pref-tz`, `sb-pref-rows` | Written by Project settings; no other page reads them |
| Cookie | `sidebar_state` | Written, never read |

Not persisted: the selected database and branch, the installed revision, and every list in the store. A reload restores the seed data.

## Sign in

- **Route:** `/signin` (example: `/signin`)
- **Screenshot:** ![Sign in](../screenshots/signin.png)
- **Source:** `prototype/src/pages/SignIn.tsx` (`SignIn`)
- **Screen IDs:** AC-01
- **Purpose:** Start a single sign-on round trip and land on the projects list.

### Structure
- Full viewport, outside the shell (no sidebar, no top bar). `grid min-h-svh lg:grid-cols-[1fr_1.1fr]`.
- Left column (`flex flex-col justify-between p-8 lg:p-12`):
  - Top: `Mark` and wordmark `supabricks`.
  - Middle (`max-w-sm`, centred): `h1` `Sign in`; paragraph `Use your work account. Access to projects and data is set by your administrators.`; full-width large button `Continue with single sign-on` (LockKeyhole icon); a two-row definition list under a top border: `Server` = `analytics.internal.example:8443` (mono), `Provider` = `corporate`; a `BackingTag id="AC-01"`.
  - Bottom: `Supabricks stores no passwords. If you cannot sign in, ask whoever manages this server.`
- Right column (hidden below `lg`, `border-l bg-muted/40`): tagline `One dataset. PostgreSQL for the application, Spark for the analysis.` with the two engine words coloured, then two mono cards with an engine-coloured left stripe: `public.orders` / `rows, as they are written` and `sales_analytics.app.orders` / `the same rows, as columns`.

### Components
| Component | Kind | Used for |
|---|---|---|
| `BackingTag` | shared (`components/common.tsx`) | AC-01 marker (renders nothing because AC-01 is live) |
| `Mark` | shared (exported from `App.tsx`) | Logo |
| `Button` | ui | Sign-in button |
| `EngineCard` | inline | The two striped sample cards |
| `KeyValueList` | inline | Server / Provider list |

### Interactions and states
- Clicking the button disables it, swaps the icon for a spinner and the label for `Waiting for your identity provider`, then navigates to `/home` after 900 ms (`setTimeout`). No form fields, no error state.

### Data
- Nothing from the store. Server address, provider name and the sample table names are hard-coded in JSX.

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Sign in through an identity provider (OpenID Connect) | AC-01 | live | - | Governed server signs people in with OIDC |

## Projects

- **Route:** `/home` (example: `/home`)
- **Screenshot:** ![Projects](../screenshots/home.png)
- **Source:** `prototype/src/pages/Home.tsx` (`Home`, default export)
- **Screen IDs:** G-05, HM-01, HM-01b
- **Purpose:** List the projects on the installation, open one, or create a new one.

### Structure
- Padded page, installation-level sidebar.
- `PageHeader`: title `Projects`; description `A project holds databases, sync pipelines, notebooks and saved queries that belong together. Its definition lives in a folder you can put under version control.`; actions `Import package` (outline, Upload icon) and `New project` (primary, Plus icon).
- Filter row: search input (`w-64`, placeholder `Filter projects`), count text `<n> projects`, `BackingTag id="HM-01b"`.
- Card grid `grid gap-3 md:grid-cols-2 xl:grid-cols-3`. Each card is a `<button>` (`rounded-lg border bg-card p-4`; the current project gets `border-primary/60`):
  - Row 1: project name (`text-[15px] font-semibold`) and `StatusBadge` (`running` / `stopped`).
  - Row 2: FolderOpen icon and the folder path in mono.
  - Row 3 (top border, three columns): `Databases` (teal square), `Pipelines`, `Notebooks` (amber square), each with a count.
  - Row 4: `Last active <lastActive, lower-cased>`.

### Components
| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `StatusBadge`, `BackingTag` | shared (`components/common.tsx`) | Header, project state, backend marker |
| `Button`, `Input`, `Label`, `Dialog*`, `RadioGroup`, `RadioGroupItem` | ui | Actions, filter, new project dialog |
| `ProjectCard` | inline | One project tile |
| `SearchInput` | inline | Input with leading Search icon |
| `ChoiceCard` | inline | Bordered radio option with title and sub-text |

### Interactions and states
- Filter: substring match of the lower-cased query against the project name. No empty state: zero matches shows `0 projects` and an empty grid.
- Opening a card:
  - current project (`sales-analytics`) -> `/overview`;
  - a project created in this session with no pipelines -> `/welcome/<name>`;
  - anything else -> toast `<name> opens in its own window` with description `Only sales-analytics has data in this prototype.`
- `Import package` -> toast `Choose a .sbproj package to import (simulated)`.
- `New project` dialog: title `New project`, description `Creates a project folder and a first PostgreSQL database called main.`
  - Field `Name` (placeholder `my-project`) with a live mono path preview `~/projects/<name>`.
  - Radio cards: `Empty` (`One empty database, ready for your tables.`) and `Sample data` (`An orders and customers dataset with a sync pipeline and a notebook, to explore the product.`). Default `Empty`.
  - Footer: `Cancel`, `Create project`. The latter is disabled until the name matches `^[a-zA-Z0-9]([a-zA-Z0-9-]{0,38}[a-zA-Z0-9])?$` and is not already used. No inline validation message.
  - On create: the project is appended to local state, toast `Project <name> created`; with `Empty` the page navigates to `/welcome/<name>`, with `Sample data` it stays on the list.
- Created projects live in component state only and vanish when the page unmounts.

### Data
- `PROJECTS` from `lib/data.ts`, copied into local state. `Project = { id, name, path, databases: number, pipelines: number, notebooks: number, lastActive: string, created: string, current?: boolean, state: 'running' | 'stopped' }`.
- Seed rows: `sales-analytics` (current, running), `finance-ops` (running), `growth` (stopped).
- New projects are stamped `created: '2026-10-10'`; that literal date is what routes a card to the first-run page.

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Projects: list, create and open | HM-01 | live | - | Untagged on the page |
| Rename, stop and delete a project | HM-01b | new | #287 | Tagged in the filter row, although the page offers none of those actions; project state is shown on each card |

## First run

- **Route:** `/welcome/:name` (example: `/welcome/new-project`)
- **Screenshot:** ![First run](../screenshots/welcome-new-project.png)
- **Source:** `prototype/src/pages/Welcome.tsx` (`Welcome`)
- **Screen IDs:** FR-01, FR-02
- **Purpose:** Walk a new project from an empty database to a first analytical query in five guided steps.

### Structure
- Padded page with its own inner container `mx-auto max-w-5xl`; installation-level sidebar; breadcrumb `Projects > <name>`. Any `:name` renders.
- Header: caption `New project`; `h1` `<name> is ready` (`text-[1.75rem]`); paragraph `It has one empty PostgreSQL database called main, running now. These five steps take about ten minutes and show everything the product does.`
- Two columns `lg:grid-cols-[minmax(0,1fr)_320px]`.
- Left: ordered list of five step cards. Each has a numbered circle (green check when done), an icon and title, then either the explanation or the result line.

| # | Title | Automatic action button | Secondary link | Result line when done | Result link |
|---|---|---|---|---|---|
| 1 | `Put some data in` | (four option tiles, see below) | - | `main has 3 tables: customers, orders and order_items` | `Open the table editor` -> `/tables` |
| 2 | `Try a change on a branch` | `Create a branch called dev` | `Do it myself` -> `/branches` | `Branch dev was made from main` | `Open branches` |
| 3 | `Publish your tables for analysis` | `Turn on sync for main` | `Do it myself` -> `/sync` | `Sync is on for main: 3 tables, a few seconds behind` | `Open sync` |
| 4 | `Ask a question across all of it` | `Run a first query` | `Do it myself` -> `/analytics/sql` | `Revenue by region returned 4 rows in 1.2 s` | `Open Spark SQL` |
| 5 | `Bring in your team` | `Skip for now` | `Set up access` -> `/access/roles` | `Skipped. You can do this any time from Access.` | `Open access` |

- Step 1 option tiles (`sm:grid-cols-2`): `Import a file` (`CSV, JSON or Parquet becomes a table.`) -> `/import/new`; `Load sample tables` (`Customers, orders and order items, about 100,000 rows.`, compact `BackingTag id="FR-02"`) -> completes the step; `Write SQL` (`Create tables yourself in the SQL editor.`) -> `/sql`; `Connect your application` (`Use the connection string on the right.`) -> toast.
- After step 5: a green-tinted card `That is the whole loop` with button `Go to the project` -> `/overview`.
- Right: `aside` `sticky top-16`:
  - Card `What you have`: `Database main` = `Running`; `Tables` 0 then 3; `Branches` 1 then 2; `Analytical tables` 0 then 3; then `CopyField` `Connection string` with the password masked.
  - `Or from a terminal`: `CodeBlock` with three CLI lines (`supabricks connect main --uri`, `supabricks branch create dev --from main`, `supabricks sync create main`).
  - Ghost button `Skip the tour` -> `/overview`.

### Components
| Component | Kind | Used for |
|---|---|---|
| `CopyField`, `CodeBlock`, `BackingTag` | shared (`components/common.tsx`) | Connection string, CLI snippet, FR-02 marker |
| `Button` | ui | Step actions |
| `StepCard` / `GuidedSteps` | inline | Numbered step with pending, current and done states |
| `OptionTile` | inline | The four data-source tiles |
| `InlineProgress` | inline | Spinner plus thin progress bar |
| `SummaryCard` | inline | `What you have` key/value card |

### Interactions and states
- Only the first not-done step is "current": full opacity, darker border, action buttons visible. Later steps are `opacity-60` with no controls. Steps cannot be done out of order.
- Running an automatic action shows a spinner and a bar that advances 25% every 260 ms, then marks the step done (about 1.3 s, `setTimeout` chain). The counts in `What you have` change as steps complete.
- `Connect your application` -> toast `Copy the connection string from the panel on the right.`
- Progress is component state; leaving the page resets it. The links out go to the `sales-analytics` pages, not to a new empty project.
- Reachable from the user menu (`Show the first-run screen`), from creating an `Empty` project, or by URL.

### Data
- `STEPS` constant in the file: `{ id, title, why, icon, tone?, auto, done, to, open }`.
- Connection string `postgresql://app_owner:npg_T4kq9WzLm2Xc@analytics.internal.example:5432/main` and all counts are hard-coded.

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| New project guided steps | FR-01 | (not in `backing.ts`) | - | `SCREENS.md` lists it as console only |
| Sample tables for a new project | FR-02 | new | #315 | No sample dataset ships with the release |

## Project overview

- **Route:** `/overview` (example: `/overview`)
- **Screenshot:** ![Project overview](../screenshots/overview.png)
- **Source:** `prototype/src/pages/Home.tsx` (`Overview`)
- **Screen IDs:** G-06, HM-02, HM-03, HM-04, HM-05, OP-05 (agent connection dialog)
- **Purpose:** See the whole project at a glance (databases, how each is synced, what that produces), spot a blocked pipeline, and jump back into recent work.

### Structure
- Padded page, project-level sidebar. It does not use `PageHeader`; the header is hand-built.
- Header row:
  - Left: `h1` `sales-analytics`, then an inline `dl`: `Runs` `On this device`, `Folder` `~/projects/sales-analytics`, `Created` `2026-08-14`, `Supabricks` `0.1.0-alpha.36`.
  - Right: `Connect an agent` (outline, Bot icon) and `New` (primary dropdown) with items `Database` -> `/databases`, `Branch` -> `/branches`, `Sync pipeline` -> `/sync/new`, `SQL query` -> `/sql`, `Notebook` -> `/notebooks?new=1`.
- Blocked banner, one per pipeline in state `blocked` (one with the seed data): a full-width link to `/sync/<id>` with a red dot, `Sync is blocked on <db> / <branch>. <blocked.title>. Its analytical tables have not updated since <lastSuccess>.` and a trailing `Review`.
- Project map (`section` `rounded-lg border bg-muted/30 p-5`), three columns `grid-cols-[minmax(0,1fr)_minmax(180px,1.1fr)_minmax(0,1fr)]`:
  - Column captions: `PostgreSQL` (teal square, `BackingTag id="HM-05"`), `Sync`, `Analytics` (amber square).
  - One row per pipeline, grouped by database; a database with no pipeline gets one row.
  - Left cell: on a database's first row, a card with a teal left stripe linking to `/databases/<name>`: name, `StatusBadge`, `<n> branches, <vcpu> vCPU, <size>`. Later rows of the same database show a dashed elbow connector instead.
  - Middle cell (links to `/sync/<id>`): `<branch>, <mode>`; a line with an arrowhead (teal-to-amber gradient, or grey when blocked or paused); a status line: `Blocked: needs a resync` (red), `Paused`, or the freshness text (for example `3.1 s behind`, `As of 11 minutes ago`). With no pipeline: a dashed line and the link `Not synced. Set up sync` -> `/sync/new`.
  - Right cell: a card with an amber left stripe linking to `/catalog`: `<n> Delta tables`, `version <n>`, and the table names in mono. With no pipeline: a dashed box `No analytical tables`.
- Stat strip (`grid-cols-2 lg:grid-cols-4`), each `Stat` wrapped in a link: `Spark sessions` (`1 of 2`, `analytical slots in use`) -> `/analytics/sessions`; `Notebooks` (count, `<n> with a running kernel`) -> `/notebooks`; `Published` (count, `datasets other projects can bind`) -> `/catalog/publications`; `Shared with you` (count, `<n> more available to bind`) -> `/catalog/shared`.
- Three flush `Section` lists, `lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(0,0.9fr)]`:
  - `Pick up where you left off`: kind icon (teal for query and table, amber for notebook and pipeline), name, where, when. Each row links to the item.
  - `Activity`: time, text (red when failed), area. Each row links to the related page.
  - `Services`: state dot, service name, detail. Not links.

### Components
| Component | Kind | Used for |
|---|---|---|
| `Section`, `Stat`, `StatusBadge`, `BackingTag`, `CopyField`, `CodeBlock` | shared (`components/common.tsx`) | Lists, figures, states, markers, agent dialog |
| `Button`, `DropdownMenu*`, `Dialog*` | ui | Header actions, agent dialog |
| `MapRow` | local (`MapRow`) | One database / sync / analytics row of the project map |
| `freshness` | shared helper (exported from `pages/Sync.tsx`) | Freshness text of a pipeline |
| `PageHeaderWithMeta` | inline | Title plus label/value strip plus actions |
| `AttentionBanner` | inline | Blocked-sync link banner |
| `EngineCard`, `FlowArrow` | inline | Striped endpoint cards and the connecting arrow |
| `LinkList` | inline | The three `ul.divide-y` lists inside flush sections |

### Interactions and states
- `Connect an agent` opens a dialog (`sm:max-w-xl`): title `Connect a coding agent`; description `Agents work with this project through the same operations as this console: create a branch, run a query, start a sync, read the catalog.`; `CopyField` `Start the MCP server for this project` = `supabricks mcp --project ~/projects/sales-analytics`; `Or add it to your agent's configuration` with a JSON `CodeBlock`; closing paragraph about agent-created branches. No footer buttons.
- Everything else is navigation. There is no loading, empty or error state; a project with no databases would render an empty map.
- The three section tags are compact `BackingTag`s (a one-character `!` or `i`).

### Data
- Store: `databases`, `branches`, `pipelines`, `sessions`, `notebooks`, `publications`, `shared`.
- `Database = { id, name, pg, state: 'running' | 'suspended' | 'provisioning', size, autosuspendMin, storageMb, connections, created, lastActive, port }`; the map uses `name`, `state`, `size` (looked up in `SIZES` for vCPU) and `storageMb`.
- `Pipeline` fields used: `id`, `db`, `branch`, `mode`, `state`, `tables: string[]`, `version`, `lastSuccess`, `lagMs`, `blocked?: { title, detail }`.
- `RECENT: { kind: 'notebook' | 'query' | 'table' | 'pipeline', name, where, when, to }[]`, `ACTIVITY: { when, what, area, status, to }[]`, `SERVICES: [name, detail, state][]`, `SLOTS = 2`, `slotsOf(session)`.
- Hard-coded in JSX: the project name, the four header facts, the agent command and JSON. The header says `Runs` `On this device` and `Supabricks` `0.1.0-alpha.36`, while the Server page says release `0.1.0-alpha.14` on a governed Linux server and Project settings shows a server folder; the rebuild needs one source for these.

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Project map: databases, pipelines and analytical tables together | HM-05 | live | - | Assembled in the console; the tag renders nothing |
| Recent work across notebooks, queries, tables and pipelines | HM-02 | new | #286 | No record of recently opened items |
| One activity feed across the project | HM-03 | new | #285 | Operations are tracked per feature only |
| Health of each service | HM-04 | api | - | `status` and `doctor` report per process on the CLI |
| Agents and MCP connection snippet | OP-05 | (not in `backing.ts`) | - | `SCREENS.md` marks it API (CLI-only) |

## Project definition

- **Route:** `/project`, `/project/:tab` (example: `/project`)
- **Screenshot:** ![Project definition](../screenshots/project.png)
- **Source:** `prototype/src/pages/Project.tsx` (`Project`, default export), data in `prototype/src/lib/project.ts`
- **Screen IDs:** PJ-01, PJ-02 (frame); OP-03 in `SCREENS.md`
- **Purpose:** Show what the project folder declares, whether it matches what is installed, and give access to the four tabs that inspect, install and package it.

This section describes the frame shared by all four tabs. Each tab has its own URL segment and its own sub-section below (headings one level deeper). `/project` and `/project/definition` render the same view.

### Structure
- Padded page, project-level sidebar (item `Definition`). The page title is `Project`; the breadcrumb says `Definition > Resources|Files|Deploy|Package`.
- Hand-built header (no `PageHeader`):
  - `h1` `Project`; paragraph `Everything that makes up sales-analytics, declared in one folder: its databases, migrations, saved queries, notebooks and Python environment. The folder is what you version, package and move.`
  - Inline `dl`: `Folder` `~/projects/sales-analytics`, `Package version` `0.4.0`, `Installed` `Revision <installedRev>`, `Targets` `local (default), staging`, `Needs` `PostgreSQL 17, Spark SQL, notebooks, shared datasets`.
  - Actions: `Export` (outline) -> `/project/package`; primary `Install 2 changes` -> `/project/deploy`, which becomes a disabled `Up to date` once the folder has been applied.
- Warning banner (hidden on the Deploy tab and once applied): link to `/project/deploy` with an amber dot, `The folder has changed since revision 3 was installed. migration.add_loyalty_points and notebook.churn_features are not in effect yet.` and `Review and install`.
- Tab bar: `Tabs` with `TabsList variant="line"` (`h-10 w-full justify-start border-b`), four triggers with icons: `Definition`, `Files`, `Deploy`, `Package`.

### Components
| Component | Kind | Used for |
|---|---|---|
| `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`, `Button` | ui | Tab bar and header actions |
| `useResources` | local (`useResources`) | Derives resource states from `installedRev` (`rs`, `done`, `pending`) |
| `PageHeaderWithMeta` | inline | Title, description, label/value strip, actions |
| `AttentionBanner` | inline | "Folder has changed" link banner |
| `RoutedTabs` | inline | Tabs whose value is a URL segment |

### Interactions and states
- Changing tab navigates to `/project/<tab>`. An unknown segment renders the frame with no tab content.
- Two global states, driven by the store's `installedRev` (seed 3): "changes pending" (`installedRev === 3`) and "up to date" (`installedRev > 3`, reached by applying a plan on the Deploy tab). The header button, the banner and three of the tabs react to it.

### Data
- `RESOURCES: Resource[]` (14 entries). `Resource = { key, group: 'database' | 'migration' | 'fixture' | 'query' | 'notebook' | 'environment' | 'dataset', kind, engine: 'pg' | 'spark' | 'none', file?, database?, dependsOn: string[], state: 'installed' | 'changed' | 'new' | 'retained', fields: [string, string][], bound?, to?, action, actionDetail, body? }`.
- Seed states: one `new` (`migration.add_loyalty_points`), one `changed` (`notebook.churn_features`), one `retained` (`query.find_customer`), eleven `installed`.
- Label maps in the page file: `STATE` (`Installed`, `Changed since install`, `Not installed yet`, `No longer declared, kept`) and `ACTION` (`Keep`, `Prepare`, `Run migration`, `Load table`, `Install`).
- Hard-coded in JSX: every header fact except the revision number.

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Read the project definition: resources, dependencies, capabilities, targets | PJ-01 | live | - | Untagged |
| Whether the folder matches what is installed | PJ-02 | live | - | Untagged; drives the banner |
| Deploy to another installation by target | PJ-09 | new | #293 | Untagged; the header lists `Targets` as labels only |

### Project: Definition tab

- **Route:** `/project`, `/project/definition` (example: `/project/definition`)
- **Screenshot:** ![Project: Definition tab](../screenshots/project-definition.png)
- **Source:** `prototype/src/pages/Project.tsx` (`Definition`, `Graph`)
- **Screen IDs:** PJ-01, PJ-07, PJ-08, PJ-10
- **Purpose:** Read the declared resources as a dependency graph, an ordered list or the raw file, and inspect any one of them.

#### Structure
- Toolbar row: legend `PostgreSQL` (teal square) and `Analytics` (amber square); text `13 resources. Lines show what must exist before each one is applied.`; `BackingTag id="PJ-07"`; right-aligned `ToggleGroup` (outline, small): `Graph`, `Apply order`, `supabricks.toml`.
- View `Graph` (default): a horizontally scrollable panel (`rounded-lg border bg-muted/30 p-5`). Resources are laid out in dependency layers, four columns with the seed data, captioned `Applied first` and `Applied last` at the ends. Nodes are 208 x 46 px buttons at a 250 px column pitch with a 10 px row gap; curved SVG lines join each resource to what it needs. A node shows the key in mono and either its kind or, when not installed, its state label. Left stripe colour is teal (PostgreSQL), amber (Spark) or border grey (none); `new` nodes have a dashed blue border, `changed` nodes an amber border.
- View `Apply order`: bordered table with columns `#`, `Resource`, `Kind`, `File`, `Needs`, `Status`. Rows are clickable.
- View `supabricks.toml`: a read-only `pre` (`max-h-[560px]`, scrolls) with the file text.
- Below, two flush sections side by side (`lg:grid-cols-2`):
  - `Kept from earlier versions` (`BackingTag id="PJ-10"`): description `Resources that were installed and are no longer declared. Applying a project never deletes anything.`; rows of key plus `<kind>, <file>`.
  - `In this installation, not in the definition` (`BackingTag id="PJ-08"`): description `These exist here but would not come along if you moved the project.`; four link rows (`Database scratch`, `5 branches of app`, `4 sync pipelines`, `Notebook getting-started.ipynb`) each with a reason.

#### Components
| Component | Kind | Used for |
|---|---|---|
| `Section`, `BackingTag` | shared (`components/common.tsx`) | The two lower lists and markers |
| `highlight` | shared (`components/sql.tsx`) | Colouring a resource's SQL body in the sheet |
| `ToggleGroup`, `ToggleGroupItem`, `Table*`, `Sheet*`, `Button` | ui | View switch, list view, detail sheet |
| `Graph` | local (`Graph`) | Layered dependency graph |
| `layers` | shared helper (`lib/project.ts`) | Dependencies-first layering |
| `ResourceKey` | inline | Colour square plus mono key |
| `KeyValueList` | inline | `dl grid-cols-[auto_1fr]` in the sheet |

#### Interactions and states
- Clicking a node or a list row opens a right-hand `Sheet` (`sm:max-w-lg`) and, in the graph, selects the node: primary ring, its lines thicken and turn primary, unrelated nodes dim to 45%.
- Sheet contents: title = colour square and key; description `<kind>. <state label>`; `dl` with `File` (if any), the resource's own fields, `Needs`, `Needed by` (`nothing` when empty); for bound resources a box `In this installation it is` with the real database or publication and an explanatory sentence; `Contents` (highlighted SQL) when the resource has a body; `On the next apply` with `<Action>. <detail>`; and, when the resource has a target, an outline button `Open <kind>`.
- Closing the sheet clears the selection.
- The retained resource is listed in `Kept from earlier versions` but is not in the graph or list, so it has no sheet.
- After a plan is applied, `new` and `changed` resources display as installed.

#### Data
- `rs` from `useResources`, `layers()`, `RUNTIME_ONLY: [what, why, to][]`, `TOML: string`.
- Node size and spacing constants `NW = 208`, `NH = 46`, `CW = 250`, `RG = 10` are in the page file.

#### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Read the project definition | PJ-01 | live | - | Untagged; `project inspect / validate` |
| Edit the definition from the console | PJ-07 | new | #291 | Tagged in the toolbar; the page offers no editing |
| Declare sync pipelines and branches in the project | PJ-08 | new | #292 | Tags the "not in the definition" list |
| Remove retained resources | PJ-10 | new | #294 | Tags the "kept" list; there is no remove action |

### Project: Files tab

- **Route:** `/project/files` (example: `/project/files`)
- **Screenshot:** ![Project: Files tab](../screenshots/project-files.png)
- **Source:** `prototype/src/pages/Project.tsx` (`Files`)
- **Screen IDs:** PJ-01, PJ-04 (what a package contains); no tags on the tab
- **Purpose:** See exactly which files a package would carry, which stay behind, and why.

#### Structure
- Stat strip (`grid-cols-2 lg:grid-cols-4`): `Files that travel` (14, `of 1,024 allowed`), `Source size` (`of 32 MiB allowed`), `Dependency bundles` (`of 256 MiB allowed`), `Package size` (`of 300 MiB allowed`).
- Flush section `Files that travel` with description `Exactly what a package contains: the project file, and every file a resource names or an include pattern matches. Nothing else is read.` Table columns: `Path` (mono), `Included by` (mono, muted), `Size` (right-aligned), `Since last install` (`New` blue, `Changed` amber, `Unchanged` muted).
- Two sections side by side: `In the folder, left behind` (flush list of path plus reason) and `What never travels` (padded bulleted list of five sentences).

#### Components
| Component | Kind | Used for |
|---|---|---|
| `Stat`, `Section` | shared (`components/common.tsx`) | Figures and groups |
| `Table*` | ui | File table |
| `StatStrip` | inline | Four-up stat grid |
| `ToneText` | inline | Coloured status word in a cell |

#### Interactions and states
- Read-only; no controls. The `Since last install` column does not change after a plan is applied.

#### Data
- `FILES: { path, bytes, by, changed?: 'new' | 'changed' }[]` (14 rows), `NOT_PACKAGED: [path, why][]`, `EXCLUSIONS: string[]`, `fmtSize(bytes)`.
- Sizes are computed: source = files outside `dependencies/`; package size = total x 0.97. The four limits are hard-coded sub-texts.

#### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Package: preview, export, inspect, unpack as a new project | PJ-04 | live | - | Untagged; the file list is the package preview |
| Which resources changed since the last install | PJ-02b | new | #289 | Untagged here, but the per-file `Since last install` column depends on it |

### Project: Deploy tab

- **Route:** `/project/deploy` (example: `/project/deploy`)
- **Screenshot:** ![Project: Deploy tab](../screenshots/project-deploy.png)
- **Source:** `prototype/src/pages/Project.tsx` (`Deploy`)
- **Screen IDs:** PJ-02, PJ-02b, PJ-03, PJ-03b
- **Purpose:** Plan the changes between the folder and the installation, review the steps, apply them and see past applies.

#### Structure
- Row of two sections (`lg:grid-cols-2`):
  - `This deployment` (description `A deployment is one installed copy of the project. The same project can be deployed more than once, here or on another machine.`): `dl` with `Folder`, `Target` (`local (development)`), `Installed` (`Revision 3, package 0.3.0, Oct 8, 16:02`), `Folder status` (amber `2 resources differ from what is installed` or green `Matches what is installed`), `Deployment ID`, `Access` (`Local owner`).
  - `What the names mean here` (flush; description `The definition uses names. Each deployment decides which real database or dataset a name refers to.`): one row per bound resource, `key -> bound value`.
- Install section (`BackingTag id="PJ-02b"`), whose title, description, action buttons and body depend on the phase (see below).
- Flush section `History` (`BackingTag id="PJ-03b"`): table columns `Revision` (with an `active` chip on the installed one; blank for a failed apply), `Package`, `Applied`, `Result` (`Succeeded` green / `Failed` red), `What changed`.

#### Components
| Component | Kind | Used for |
|---|---|---|
| `Section`, `BackingTag` | shared (`components/common.tsx`) | All groups |
| `Table*`, `Button` | ui | Plan and history tables, phase actions |
| `KeyValueList` | inline | Deployment facts |
| `ResourceKey` | inline | Colour square plus mono key |
| `CheckpointList` | inline | Ordered steps with done / running / pending icons |
| `PlanReview` | inline | Step table plus the consequences footer |

#### Interactions and states
| Phase | Section title | Description | Buttons | Body |
|---|---|---|---|---|
| idle, changes pending | `Install changes` | `Planning reads the folder and lists every step it would take. Nothing changes until you apply.` | `Plan changes` | List of pending resources: key, state label, file |
| planned | `Review the plan` | `These steps run in order. A plan is tied to this exact folder and installation; if either changes, plan again.` | `Discard plan`, `Apply plan` | Table `#`, `Resource`, `Action`, `What happens` (13 steps, the two that change are highlighted), then a footer with `Kept, not deleted:`, `Not undone on failure:`, `Never run:` and the mono line `Plan 7c1f…a92e for source 41be…0d73` |
| applying | `Applying` | none | `Cancel` | Five checkpoints: `Store the reviewed source`, `Prepare environments offline`, `Create or keep databases`, `Run migrations, load fixtures, install queries and notebooks`, `Activate the new revision`; the fourth shows `migration.add_loyalty_points` while it runs |
| cancelled | `Install changes` | none | `Plan again` | `Apply cancelled. Steps that had finished are kept and revision 3 stays active. Plan again to continue.` |
| idle, up to date | `Install changes` | `The folder and the installation match. Edit the project to plan again.` | `Plan changes` (disabled) | `Nothing to install.` with a green check |

- Applying is a `setInterval` advancing one checkpoint every 1100 ms. On completion it increments `installedRev` in the store, returns to idle, shows toast `Revision 4 is active`, and prepends a `Just now` row to `History`. The interval is not cleared if the page unmounts mid-apply.
- `Cancel` stops the interval; nothing is rolled back or recorded.

#### Data
- Store: `installedRev: number`, `setInstalledRev`.
- `CHECKPOINTS: string[]`; `APPLIES: { revision, version, when, state: 'succeeded' | 'failed', steps, key, note }[]` (four rows, one failed; `steps` and `key` are not displayed).
- Plan order: the environment resource first, then the dependency layers of everything else that is not retained.
- Hard-coded in JSX: folder, target, deployment ID, access, package versions, the plan hash line and the three footer sentences.

#### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Whether the folder matches what is installed | PJ-02 | live | - | Untagged; `Folder status` row |
| Which resources changed since the last install | PJ-02b | new | #289 | Tags the install section; only a whole-source hash exists |
| Plan and apply: review steps, apply, cancel, recover by key | PJ-03 | live | - | Untagged |
| History of past applies | PJ-03b | new | #290 | Tags `History` |

### Project: Package tab

- **Route:** `/project/package` (example: `/project/package`)
- **Screenshot:** ![Project: Package tab](../screenshots/project-package.png)
- **Source:** `prototype/src/pages/Project.tsx` (`Package`)
- **Screen IDs:** PJ-04, PJ-05, PJ-06
- **Purpose:** Export the project as a package, inspect and unpack someone else's package, export a small set of table rows, or fork the project.

#### Structure
- Four padded sections in a `lg:grid-cols-2` grid, each with its action button in the section header:
  - `Export this project` (description `A package is one file holding the project's definition and files. Building it twice from the same folder gives the same bytes.`): button `Preview export` / `Hide preview`. Collapsed body: `Preview shows exactly what would be packaged before anything is written.` Expanded body: `dl` with `File` (`sales-analytics-0.4.0.sbproj`), `Contains` (`13 resources, 14 files, 58.6 MiB`), `Needs at destination`, `Must be supplied there`, `Content hash`; button `Download package`; a note about notebook outputs and hashes.
  - `Open a package` (description `Inspect a package before trusting it. Inspecting and unpacking never run SQL, Python or any script.`): button `Choose package`. Before: `Packages up to 300 MiB. The file is checked against its own hash and limits before its contents are shown.` After: green line `Verified: growth-0.2.1.sbproj is intact.`; `dl` with `Project`, `Contains`, `Needs`, `Size`; buttons `Unpack as a new project` and `Discard`; a note.
  - `Table data` (`BackingTag id="PJ-05"`; description `A package carries definitions, not rows. To move a small set of real rows, export them as a separate data file.`): button `Export data`; one checkbox row per `public` table with `about <n> rows`; a limits line `<n> of 100,000 rows allowed in one data file. Up to 16 tables and 32 MiB. Importing always creates new tables; it never overwrites or appends.`
  - `Fork` (`BackingTag id="PJ-06"`; description `Start a separate project from this one. The fork gets its own identity and is not connected to this installation's databases.`): button `Fork project`; `CopyField` `From the command line` with the `supabricks project fork ...` command.

#### Components
| Component | Kind | Used for |
|---|---|---|
| `Section`, `CopyField`, `BackingTag` | shared (`components/common.tsx`) | Groups, fork command, markers |
| `Button`, `Checkbox` | ui | Actions, table selection |
| `KeyValueList` | inline | Export and inspect summaries |
| `CheckboxRow` | inline | Checkbox, mono name, right-aligned count |
| `LimitHint` | inline | Usage-against-limit sentence that turns red when exceeded |

#### Interactions and states
- `Preview export` toggles the summary (the button switches between primary and outline). `Download package` -> toast `Downloaded sales-analytics-0.4.0.sbproj (simulated)`.
- `Choose package` opens no file picker; it flips straight to the verified state. `Unpack as a new project` -> toast `Unpacked to ~/projects/growth-1 as a new, unconnected project (simulated)`. `Discard` returns to the initial state.
- Table data: `public.customers` is preselected. `Export data` is disabled when nothing is selected or the selected rows exceed 100,000, and the limits line turns red when over. Success toast `Exported <n> table(s) to sales-analytics.sbdata (simulated)`.
- `Fork project` -> toast `Forked to ~/projects/sales-analytics-fork (simulated)`.

#### Data
- `RESOURCES` and `FILES` for the counts; `TABLES` from `lib/data.ts` (`TableDef = { schema, name, rows, sizeKb, columns, indexes, constraints, comment? }`), filtered to schema `public` (five tables).
- Hard-coded in JSX: file names, `58.6 MiB` (the Files tab computes a package size of 56.8 MiB from the same data), the hash, the whole inspected-package summary, all limits.

#### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Package: preview, export, inspect, unpack as a new project | PJ-04 | live | - | Untagged; the two top sections |
| Move table data as a separate file | PJ-05 | api | - | `project data export` and friends are CLI-only |
| Fork a project, and export a saved query into the folder | PJ-06 | api | - | Only fork is shown; CLI and MCP only |

## Usage

- **Route:** `/usage` (example: `/usage`)
- **Screenshot:** ![Usage](../screenshots/usage.png)
- **Source:** `prototype/src/pages/Usage.tsx` (`Usage`, default export)
- **Screen IDs:** UQ-01, UQ-02, UQ-03
- **Purpose:** See where the project's storage and shared capacity go, who uses the analytical slots, and what could be cleaned up.

### Structure
- Padded page, project-level sidebar.
- `PageHeader`: title `Usage` with `BackingTag id="UQ-01"`; description `What sales-analytics takes up on this server and how much it runs. Nothing here is billed; it is for seeing where space and capacity go.`; action: a period `Select` (`Last 7 days`, `Last 14 days`, `Last 30 days`).
- Stat strip (four): `Storage`, `Database running time`, `Analytical session time`, `Runs`, each with a sub-line (for example `35% of the disk, up 7.20 GB in the period`).
- Section `Storage` (description `Where the space goes. The two engines share nothing on disk except that analytical tables are built from PostgreSQL.`):
  - One stacked bar of five parts, then a legend (swatch, label, GB) whose items have explanatory tooltips: `PostgreSQL data`, `Restore history`, `Branches`, `Analytical tables`, `Backups`.
  - Edge-to-edge table: `Database` (link), the five parts, `Total`, and a per-row stacked bar scaled to the largest database.
- Two `MetricChart` panels (`lg:grid-cols-2`, height 170): `Storage over time` (three lines) and `Analytical session slots in use` (two areas with a dashed `Limit 2` reference line).
- Flush section `Could be reclaimed` (description `Things that take space and look unused. Nothing is removed unless you remove it.`): rows of what, note, size, and a `Review` link. No header row.
- Two flush sections side by side:
  - `Database running time` (description `A suspended database uses storage but no compute.`): `Database`, `Compute`, `Running`, and a bar with a percentage.
  - `Analytical session time by who` (`BackingTag id="UQ-02"`; description `Who held the two session slots, people and jobs alike.`): `Who`, `Mostly`, `Sessions`, `Time`, and a bar relative to the top row.
- Flush section `Activity` (description `Work started in the last <n> days. <n> jobs are active.`): `Kind`, `Started`, `Failed`, `Total time`, and an `Open` link.
- Flush section `Limits` (`BackingTag id="UQ-03"`; description `The server has fixed limits that every project shares. This project has no limit of its own.`): header button `Set limits for this project` (always disabled); columns `Limit`, `Server allows`, `This project` (bar plus text), `Shared how`.

### Components
| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `Stat`, `BackingTag` | shared (`components/common.tsx`) | Header, groups, figures, markers |
| `MetricChart` | shared (`components/charts.tsx`) | The two time-series panels (Recharts) |
| `Who` | shared (`components/access-parts.tsx`) | Person or service account with avatar mark |
| `Select*`, `Table*`, `Tooltip*`, `Button` | ui | Period picker, tables, bar tooltips, row links |
| `Bar` | local (`Bar`) | Stacked horizontal bar with a tooltip per segment |
| `Meter` | inline | Single-value thin progress bar (four variants in this file) |
| `LegendItem` | inline | Swatch, label, value |

### Interactions and states
- The period select rescales most figures by `days / 7` and regenerates both chart series. It is local state.
- Tooltips on bar segments (`<label>: <n> GB`) and on legend items (help text).
- `This project` bars turn amber at 80% of a limit or above.
- Row links: database names, `Review` and `Open` navigate to the related pages.
- The `Set limits for this project` button has no enabled state.

### Data
- Store: `databases` (rows, names, compute size) and `jobs` (count of `state === 'active'`).
- Constants in the page file: `PARTS` (`{ key, label, color, help }`), `BY_DB: Record<dbId, Record<part, GB>>`, `DISK_GB = 200`.
- Arrays declared inside the component and therefore hard-coded: `sessions` (`{ who, kind, hours, count }`), `compute` (`{ db, hours }`), `activity` (`{ kind, to, count, failed, time }`), `reclaim` (`{ what, size, note, to }`, zero-size rows filtered out), `limits` (`{ name, limit, used, of, text, scope }`).
- Chart data is generated with `series()` from `lib/data.ts` (deterministic pseudo-random).

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Per-project usage over time: storage by kind, running time, session time, runs | UQ-01 | new | #300, #246 | Tags the page title |
| Analytical session time by person and job | UQ-02 | new | #300, #272 | A session record has no owner |
| Limits per project | UQ-03 | new | #300 | Every limit is installation-wide and fixed |

## Project settings

- **Route:** `/settings` (example: `/settings`)
- **Screenshot:** ![Project settings](../screenshots/settings.png)
- **Source:** `prototype/src/pages/Settings.tsx` (`ProjectSettings`, default export)
- **Screen IDs:** HM-01b, ST-02, HM-04; OP-03 in `SCREENS.md`
- **Purpose:** Rename and describe the project, set personal defaults, restart or stop its services, and delete it.

### Structure
- Padded page narrowed to `max-w-4xl`; sections stacked with `gap-9`.
- `PageHeader`: title `Project settings`; description `How sales-analytics is named, how it behaves for you, and the services that run it.`
- Section `General`:
  - `Name` input (`BackingTag id="HM-01b"`) with an outline `Rename` button beside it.
  - `Description` textarea, two rows (`BackingTag id="ST-02"`), with a small outline `Save` button below.
  - Two `CopyField`s side by side: `Project ID` (`prj_sales_8f2a91c4`) and `Folder on the server` (`/srv/supabricks/projects/sales-analytics`).
  - Divided rows (label column 200 px): `Created` `2026-08-14`; `Definition` `supabricks.toml, format 2, installed revision 3`; `Contains` `<n> databases, <n> sync pipelines, <n> notebooks, <n> jobs`.
- Section `Your preferences` (description `These apply to you in this project and are kept in this browser.`), four divided rows:
  - `Open the SQL editor on`: select of database names.
  - `SQL editor starts read-only`: switch plus `Writing needs a switch in the editor each time.`
  - `Rows shown when browsing a table`: select `50`, `100`, `200`, `500`, `1000`.
  - `Show times in`: select `UTC`, `My time zone`.
- Flush section `Services` (`BackingTag id="HM-04"`; description `The processes that run this project. They start on demand and restart themselves if they stop answering.`): header button `Stop project` / `Start project` with a compact `BackingTag id="HM-01b"`. Headerless table: service name, detail, `StatusBadge`, ghost `Restart` button.
- Danger box (`rounded-lg border border-destructive/30`): `Delete this project` (`BackingTag id="HM-01b"`), a sentence listing what is removed and that `finance-ops` would lose a dataset, and an outline red-text button `Delete project`.

### Components
| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `CopyField`, `StatusBadge`, `ConfirmDelete`, `BackingTag` | shared (`components/common.tsx`) | Header, groups, IDs, service state, delete dialog, markers |
| `Input`, `Textarea`, `Label`, `Select*`, `Switch`, `Table*`, `Button` | ui | Form controls and service table |
| `SettingRow` | inline | The `row` class string: label / control row in a divided list |
| `DangerZone` | inline | Red-bordered destructive action box |
| `ServiceRow` | inline | Service with state and restart |

### Interactions and states
- `Rename` is disabled until the name differs from `sales-analytics` and passes the same pattern as the new-project dialog. Toast `Project renamed to <name>` with description `Its ID and the datasets other projects read from it are unchanged.` Nothing else in the app changes name.
- `Save` -> toast `Description saved`.
- Each preference writes straight to `localStorage` (`sb-pref-<key>`); defaults `app`, read-only on, `200`, `utc`. There is no save button.
- `Restart` sets one service to `starting` for 1500 ms, then back to `running`; the button is disabled unless the service is `running`.
- `Stop project` sets every service to `stopped` (detail `Not running`) and toasts `Project stopped` with description `Data is kept. Connections, sync and jobs are paused until you start it again.`; the button becomes `Start project` (toast `Project started`). The rest of the app does not react.
- `Delete project` opens `ConfirmDelete` (type `sales-analytics` to enable `Delete project`); confirming toasts `sales-analytics deleted (simulated)` and navigates to `/home`, where the project is still listed.

### Data
- Store: `databases`, `pipelines`, `notebooks`, `jobs` (counts and the database select).
- `PROJECT = 'sales-analytics'` from `lib/access.tsx`; `SERVICES` from `lib/data.ts`, copied into local state as `{ n, d, s }` with `on this device` rewritten to `on the server`.
- Hard-coded in JSX: the description text, project ID, server folder, created date, `installed revision 3` (does not follow `installedRev`).

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Rename, stop and delete a project | HM-01b | new | #287 | Tagged three times: name, stop button, delete box |
| Project description | ST-02 | new | #314 | Nowhere to keep a description today |
| Health of each service | HM-04 | api | - | Per-process status exists on the CLI; restart is shown under the same tag |

## Administration: Usage

- **Route:** `/admin/usage` (example: `/admin/usage`)
- **Screenshot:** ![Administration: Usage](../screenshots/admin-usage.png)
- **Source:** `prototype/src/pages/Usage.tsx` (`AllUsage`)
- **Screen IDs:** UQ-04, UQ-03
- **Purpose:** Let an administrator see how disk and shared capacity are divided between projects.

### Structure
- Padded page, installation-level sidebar (item `Usage`), breadcrumb `Administration > Usage`.
- `PageHeader`: title `Usage` with `BackingTag id="UQ-04"`; description `How the server's space and capacity are divided between projects over the last 7 days.` (typographic apostrophe in the source). No actions.
- Stat strip (four): `Disk used` (`109 of 200 GB`, `54%, full in about 5 weeks at this rate`), `Session slots busy` (`40%`, `Both in use 11% of the time`), `Runs skipped for capacity` (`7`, `No session slot was free`), `Incremental capture` (`In use`, `Held by sales-analytics`).
- Section `Disk` (description `Everything each project stores: databases, history, branches, analytical tables and backups.`): one stacked bar scaled to the 200 GB disk with a segment per project in three greys, then a legend with each project and `Free`.
- Flush section `By project`: columns `Project`, `Storage`, `Database running time`, `Session time`, `Share of session slots` (bar plus percentage), `Runs`, `Incremental capture` (`Holds it` or `Snapshot sync only`).
- Dashed note box: `Limits per project` (`BackingTag id="UQ-03"`) with a paragraph explaining that every limit is shared.

### Components
| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `Stat`, `BackingTag` | shared (`components/common.tsx`) | Header, groups, figures, markers |
| `Table*` | ui | Project table |
| `Bar` | local (`Bar`, shared with `Usage` in the same file) | Stacked disk bar |
| `Meter`, `LegendItem` | inline | Slot share bar, legend entries |
| `NoteBox` | inline | Dashed explanatory box |

### Interactions and states
- Only `sales-analytics` in the table is a link (to `/usage`). Bar segments have tooltips. No period picker, filters or other controls.

### Data
- `ALL` constant in the file: `{ name, storage: GB, dbHours, sessHours, runs, slotShare: percent, capture: boolean }[]` for three projects; `DISK_GB = 200`.
- Hard-coded in JSX: three of the four stats and all sub-lines. `ALL` gives `sales-analytics` 71.07 GB of storage; the project Usage page sums `BY_DB` to 70.84 GB.

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Usage across projects for administrators | UQ-04 | new | #300 | Nothing compares projects today |
| Limits per project | UQ-03 | new | #300 | Tags the note box |

## Administration: Server

- **Route:** `/admin/settings` (example: `/admin/settings`)
- **Screenshot:** ![Administration: Server](../screenshots/admin-settings.png)
- **Source:** `prototype/src/pages/Settings.tsx` (`InstallationSettings`)
- **Screen IDs:** ST-01, UQ-03; OP-04 in `SCREENS.md`
- **Purpose:** Show the installed release, the console address, health checks and the fixed limits of the installation, mostly read-only.

### Structure
- Padded page narrowed to `max-w-4xl`; installation-level sidebar (item `Server`); breadcrumb `Administration > Server`.
- `PageHeader`: title `Server`; description `The installation every project runs on. Most of this is set by whoever operates the server and is shown here so you can see it.`
- Section `Version` (`BackingTag id="ST-01"`), header button `Verify installation`:
  - Divided rows: `Release` (`0.1.0-alpha.14`, `Installed 2026-10-01`), `Runs on` (`Linux x86_64, governed profile`), `Engines` (`PostgreSQL 17.8, Spark-compatible engine 0.7.1, Delta Lake, Unity Catalog`), `Installed files` (state text, see below).
  - Sub-block `Upgrading`: a paragraph saying an upgrade cannot be started from the console, then a `CodeBlock` with the backup and upgrade commands.
- Section `Address` (description `Where people reach this console. Only this address is exposed; the databases and engines behind it are private.`): `Console address`, `Listens on`, `Data folder`, all mono.
- Flush section `Diagnostics` (`BackingTag id="ST-01"`; description `The same checks the operator runs from the command line.`), header button `Run checks`: headerless table of seven checks with a result icon, name and detail. Six pass; `Disk space` is a warning (`54% used. At the current rate the disk is full in about 5 weeks.`).
- Flush section `Fixed limits` (`BackingTag id="UQ-03"`; description `Built into this release. They cannot be changed here or divided between projects yet.`): columns `Limit`, `Value`, `Notes`; seven rows.

### Components
| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `CodeBlock`, `BackingTag` | shared (`components/common.tsx`) | Header, groups, upgrade commands, markers |
| `Table*`, `Button` | ui | Checks and limits tables, actions |
| `SettingRow` | inline | Label / value rows (same `row` class as Project settings) |
| `CheckRow` | inline | Pass / warn / running icon, name, detail |
| `AsyncActionButton` | inline | Button that shows a spinner and disables while its task runs |

### Interactions and states
- `Verify installation`: button disabled with a spinner for 1600 ms; the `Installed files` row goes from `Last verified Oct 1 at install` to `Checking every file against the release` to `All 1,284 files match the release, checked just now`.
- `Run checks`: for 1600 ms every row shows a spinner and an empty detail, then the same fixed results return. The page loads with results already shown.
- Nothing is editable.

### Data
- Constants in the file: `LIMITS: [name, value, notes][]` (7), `CHECKS: [ok: boolean, name, detail][]` (7).
- Hard-coded in JSX: release, platform, engines, addresses, the upgrade commands.

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Server: version, verify installation, run diagnostics | ST-01 | api | - | CLI-only today; tags `Version` and `Diagnostics` |
| Limits per project | UQ-03 | new | #300 | Tags `Fixed limits` |

## Backend status

- **Route:** `/backend` (example: `/backend`)
- **Screenshot:** ![Backend status](../screenshots/backend.png)
- **Source:** `prototype/src/pages/BackendStatus.tsx` (`BackendStatus`)
- **Screen IDs:** none (prototype tool, not a product screen)
- **Purpose:** List what every prototype screen needs from the platform; it is the table behind the `BackingTag` markers.

### Structure
- Padded page, project-level sidebar, breadcrumb `sales-analytics > Backend status`.
- `PageHeader`: title `Backend status`; a description that begins `A prototype tool, not part of the product.`; action `Copy as Markdown` (outline).
- Stat strip, three columns: `Backend ready` (40), `API only` (23), `Needs backend` (86), each with a sub-line.
- Filter `ToggleGroup` (outline, small): `Gaps` (default), `Needs backend`, `API only`, `Ready`, `All`.
- Bordered table: `ID` (mono), `Section`, `Feature`, `Status` (green / blue / amber text), `What exists today`, `Issue` (links `#<n>` to `github.com/supabricks/platform/issues/<n>` in a new tab; otherwise `Not filed` for new items or `None needed`).

### Components
| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Stat`, `copy` | shared (`components/common.tsx`) | Header, counts, clipboard plus toast |
| `Button`, `Table*`, `ToggleGroup`, `ToggleGroupItem` | ui | Action, table, filter |
| `ToneText` | inline | Status word coloured by a local `TONE` map |
| `SegmentedFilter` | inline | Single-select toggle group used as a filter |

### Interactions and states
- The filter narrows rows: `Gaps` = everything not live. No search, sort or empty state.
- `Copy as Markdown` copies the currently filtered rows as a Markdown table and toasts `Table copied as Markdown`.
- Reachable from the user menu at any time, and from the sidebar footer only while backend tags are shown.

### Data
- `BACKING: Backing[]` from `lib/backing.ts` (149 entries). `Backing = { id, section, title, status: 'live' | 'api' | 'new', note, issues?: number[] }`. `STATUS_LABEL` gives `Backend ready`, `API only, no UI yet`, `Needs backend`.

### Backend status
| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| (none) | - | - | - | The page uses no `BackingTag` and has no entry of its own |

## Reuse notes for this chapter

| Pattern | Proposed component | Where it occurs (file:line) | Props it would need |
|---|---|---|---|
| Page title with a label/value fact strip and actions, built by hand instead of `PageHeader` | `PageHeader` with a `meta` prop | `Home.tsx:67-87`, `Project.tsx:349-361`, `Welcome.tsx:36-40` | `title`, `description`, `meta: [label, value][]`, `actions`, `eyebrow` |
| Full-width tinted link banner with dot, bold lead, text and a trailing action word | `AttentionBanner` | `Home.tsx:90-92`, `Project.tsx:363-365` | `tone: 'destructive' \| 'warning'`, `lead`, `children`, `actionLabel`, `to` |
| Engine colour square used as legend or prefix | `EngineDot` / `LegendItem` | `Home.tsx:97,99,199,201`, `Project.tsx:84-85,103,130,215,229,253`, `Welcome.tsx:81,84`, `Usage.tsx:93,101,188`, `charts.tsx:15,39` | `engine: 'oltp' \| 'olap'` or `color`, `size`, `label`, `value` |
| Card with an engine-coloured inset left stripe | `EngineCard` | `Home.tsx:27,48`, `Project.tsx:62`, `SignIn.tsx:34`, also `SyncDetail.tsx:38`, `Catalog.tsx:31` | `engine`, `to` or `onClick`, `selected`, `children` |
| Compact `dl` in `grid-cols-[auto_1fr]` | `KeyValueList` | `Project.tsx:134-139,204-211,291-297,308-313`, `SignIn.tsx:21-24`, `Welcome.tsx:80-85` | `items: { label, value, mono? }[]`, `gap` |
| Divided settings rows with a fixed 200 px label column | `SettingRow` / `SettingsList` | `Settings.tsx:17` (class string), `:45`, `:50-55`, `:105-110`, `:119-123` | `label`, `children`, `hint` |
| `ul.divide-y` of `px-4 py-2.5` rows inside a flush `Section`, optionally links | `RowList` / `RowLink` | `Home.tsx:121-128,131-139,142-149`, `Project.tsx:118,121,171,215,229` | `items`, `renderRow`, `to?` |
| Four-up grid of `Stat`, sometimes each wrapped in a link | `StatStrip`, and `Stat` with `to` | `Home.tsx:112-117`, `Project.tsx:157-162`, `Usage.tsx:82-87,179-184`, `BackendStatus.tsx:27-31` | `columns`, `children`; `Stat.to` |
| Thin single-value bar with optional percentage | `Meter` | `Usage.tsx:130,138,157,197`, `Welcome.tsx:62`, also `sync-parts.tsx:97`, `SqlEditor.tsx:325`, `Import.tsx:247` | `value`, `max`, `tone`, `warnAt`, `showPercent`, `caption` |
| Stacked multi-part bar with tooltips | `StackedBar` (promote the local `Bar`) | `Usage.tsx:34-40`, used at `:91,104,187` | `parts: { label, value, color }[]`, `max`, `unit`, `className` |
| Input with a leading Search icon | `SearchInput` | `Home.tsx:186`, also `Sync.tsx:38`, `Branches.tsx:222`, `Notebooks.tsx:45`, `Databases.tsx:142`, `Jobs.tsx:212`, `Admin.tsx:62`, `Catalog.tsx:177`, `access-parts.tsx:95` | `value`, `onChange`, `placeholder`, `width`, `ariaLabel` |
| Bordered radio option with title and sub-text; clickable tile with icon, title and sub-text | `ChoiceCard`, `OptionTile` | `Home.tsx:217-223`, `Welcome.tsx:56-58` | `value`, `title`, `description`, `icon`, `selected`, `tag`, `onSelect` |
| Button that runs a timed fake task and shows a spinner | `AsyncActionButton` plus `useSimulatedTask` | `Settings.tsx:31,99,104,126`, `SignIn.tsx:18`, `Welcome.tsx:27-32`, `Project.tsx:188-196` | `onRun`, `durationMs`, `idleIcon`, `label`, `pendingLabel` |
| Ordered steps with done / current / pending marks | `StepList` | `Project.tsx:233-241`, `Welcome.tsx:44-67`, `Settings.tsx:128` | `steps: { id, title, detail }[]`, `current`, `state`, `renderActions` |
| Status word coloured from a local map, without the dot of `StatusBadge` | `ToneText`, or a `variant="text"` on `StatusBadge` | `Project.tsx:19-24,107,166,229,274`, `BackendStatus.tsx:10,48` | `status`, `label`, `tone` |
| Colour square plus mono resource key | `ResourceKey` | `Project.tsx:103,130,215,229,253` | `resourceKey`, `engine` |
| Single-select `ToggleGroup` used as view switch or filter | `SegmentedControl` | `Project.tsx:88-92`, `BackendStatus.tsx:32-38` | `options: { value, label, icon? }[]`, `value`, `onChange` |
| Tabs whose value is a route segment | `RoutedTabs` | `Project.tsx:367-378` (same idea in the database, job and sync detail pages) | `base`, `tabs: { value, label, icon }[]`, `param` |
| Table header tint `bg-muted/50 hover:bg-muted/50`, redeclared as `HEAD` per file, and the bordered table wrapper that repeats `Section flush` | `DataTable` / `TableCard` with a header variant | `Usage.tsx:15`, `Project.tsx:96-98`, `Settings.tsx:134`, `BackendStatus.tsx:39`, plus `Access.tsx:22`, `Jobs.tsx:25`, `Import.tsx:17`, `Alerts.tsx:22`, `Admin.tsx:19` | `columns`, `rows`, `tintedHeader`, `rowHeight`, `onRowClick` |
| Read-only code `pre` duplicating `SqlCode` / `CodeBlock` | use `SqlCode` (`components/sql.tsx`) or a `CodeBlock` `language` prop | `Project.tsx:114,141` | `code`, `language`, `maxHeight`, `copyable` |
| Right-hand detail `Sheet` with title, facts and sections | `DetailSheet` | `Project.tsx:125-148` | `open`, `onClose`, `title`, `description`, `children` |
| Red-bordered destructive action box | `DangerZone` | `Settings.tsx:65-70` | `title`, `description`, `actionLabel`, `onAction`, `tag` |
| Dashed explanatory box; dashed "nothing here" cell | `NoteBox` (or extend `Empty` with a compact size) | `Usage.tsx:203-206`, `Home.tsx:52` | `title`, `children`, `tag` |
| Layered dependency graph with SVG edges and selectable nodes | `DependencyGraph` | `Project.tsx:35-72` | `nodes: { id, label, sub, tone, state }[]`, `edges`, `selected`, `onSelect`, sizing |
| Database switcher written twice; branch switcher separate from `BranchSelect` | `DatabaseSwitcher`, `BranchSwitcher` | `App.tsx:253-262`, `App.tsx:327-335`, `App.tsx:344-357`, `common.tsx:182-200` | `variant: 'sidebar' \| 'breadcrumb' \| 'select'`, `showManageLink` |
| Shell parts all inline in one 350-line function | `AppSidebar`, `ProjectSwitcher`, `Breadcrumbs`, `TopBar`, `CommandPalette`, `UserMenu` | `App.tsx:171-312`, `:193-212`, `:317-342`, `:315-367`, `:428-465`, `:288-307` | navigation config (`SECTIONS`, `ADMIN`, `DB_TOOLS`, `DB_TABS`), `trail`, current user, theme and tag toggles |
| Count pill on a nav item and on the bell | `CountBadge` | `App.tsx:241`, `Alerts.tsx:51` | `count`, `tone` |
| Initials avatar for the signed-in user, separate from `Who` | reuse `Who` / `Avatar` | `App.tsx:291`, `access-parts.tsx:23-25` | `label`, `kind`, `size` |
| Project name pattern duplicated | `isValidProjectName` in `lib/` | `Home.tsx:174`, `Settings.tsx:41` | `name`, `existing?` |
| Guarded `localStorage` read/write helpers written three times | `usePersistedState` hook | `App.tsx:126,133`, `store.tsx:63-64`, `Settings.tsx:18-19` | `key`, `default`, `serialize?` |
