# Sync, analytics, notebooks and catalog

This chapter covers the analytical half of the console prototype: Sync pipelines that publish a PostgreSQL branch as Delta tables, the Analytics views over the published versions and the Spark sessions reading them, Notebooks with their Python environment, and the Unity Catalog pages for browsing, publishing and binding tables. Everything is synthetic: state lives in the React context store (`prototype/src/lib/store.tsx`), seeded from `prototype/src/lib/data.ts` and `prototype/src/lib/notebooks.ts`, and every "operation" is a `setTimeout` plus a sonner toast. The Spark SQL editor at `/analytics/sql` (`SqlEditor` with `engine="spark"`) is documented in the SQL editor chapter and is only cross-referenced here.

Chapter map (14 pages, 2 frames):

| Group | Page | Example route | Screenshot |
|---|---|---|---|
| Sync | Pipelines | `/sync` | `sync.png` |
| Sync | New pipeline | `/sync/new` | `sync-new.png` |
| Sync | Pipeline detail: Overview | `/sync/pl_7c41e0a2/overview` | `sync-pl_7c41e0a2-overview.png` |
| Sync | Pipeline detail: Runs | `/sync/pl_7c41e0a2/runs` | `sync-pl_7c41e0a2-runs.png` |
| Sync | Pipeline detail: Tables | `/sync/pl_7c41e0a2/tables` | `sync-pl_7c41e0a2-tables.png` |
| Sync | Pipeline detail: Settings | `/sync/pl_7c41e0a2/settings` | `sync-pl_7c41e0a2-settings.png` |
| Analytics | Versions | `/analytics/versions` | `analytics-versions.png` |
| Analytics | Sessions | `/analytics/sessions` | `analytics-sessions.png` |
| Notebooks | Notebooks | `/notebooks` | `notebooks.png` |
| Notebooks | Python environment | `/notebooks/environment` | `notebooks-environment.png` |
| Notebooks | Notebook editor | `/notebooks/revenue-exploration.ipynb` | `notebooks-revenue-exploration.ipynb.png` |
| Catalog | Catalog: Tables | `/catalog/explorer` | `catalog-explorer.png` |
| Catalog | Catalog: Publications | `/catalog/publications` | `catalog-publications.png` |
| Catalog | Catalog: Shared datasets | `/catalog/shared` | `catalog-shared.png` |

Conventions used below:

- "Padded" means the shell renders the page inside `mx-auto w-full max-w-[1240px] flex-1 px-8 py-7` (`App.tsx:368`). "Full-bleed" means the shell's `fullBleed` rule applies (`App.tsx:142`) and the page fills the area under the top bar.
- `BackingTag` renders nothing when the feature status is `live`, or when the store flag `showBacking` is off. Tags listed below therefore only appear for `api` ("API only") and `new` ("Needs backend") features with the flag on.
- Seed pipeline ids: `pl_7c41e0a2` (app / main, continuous, healthy), `pl_19ab55d3` (app / staging, triggered, idle), `pl_e80c2f17` (billing / main, snapshot, idle), `pl_3d9e7741` (app / feature/loyalty-points, triggered, blocked).
- Screen IDs: `SCREENS.md` and `backing.ts` do not always use the same ID for the same thing (see the notes in each page and the list at the end of the Notebooks group). Both are given where they differ.

---

**Group 1 of 4: Sync**

## Pipelines

- **Route:** `/sync` (example: `/sync`)
- **Screenshot:** ![Pipelines](../screenshots/sync.png)
- **Source:** `prototype/src/pages/Sync.tsx` (`Sync`, default export; the file also exports the helper `freshness(p)`)
- **Screen IDs:** SY-01, SY-01b, SY-07 (row actions), SY-08 (blocked row), SY-09
- **Purpose:** List every sync pipeline in the project with its mode, state and freshness, and run, pause, resume or delete one without opening it.

### Structure

Padded page.

- `PageHeader`: title "Sync"; description "Keep analytical tables current with PostgreSQL. A pipeline publishes a branch as Delta tables that Spark and notebooks can query. There are no connectors, queues or jobs to operate."; action button "New pipeline" (Plus icon) which navigates to `/sync/new`.
- Toolbar row: search input (width 16rem, Search icon inset, placeholder "Filter pipelines"), count text "`{n}` pipelines", `BackingTag` SY-01b.
- Table in a bordered card (header row tinted `bg-muted/50`, rows 44px). Columns:
  - "Pipeline": `Route` (source dot, `db / branch`, arrow, Delta dot, "Delta v`{version}`"), wrapped in a link to `/sync/:id`. The version is omitted while the pipeline is `starting`.
  - "Mode": `MODE_LABEL` ("Snapshot", "Triggered", "Continuous").
  - "Status": `StatusBadge` with the raw pipeline state.
  - "Freshness": `freshness(p)`; for a blocked pipeline the cell is red and reads "Stopped, as of `{lastSuccess}`".
  - "Schedule": continuous shows "Target `{n}` s"; otherwise `fmtEvery(everySeconds)` plus ", next `{nextRun}`" when a next run exists.
  - "Tables" (right-aligned): `tables.length`.
  - Unlabelled 48px column: row actions menu (ghost icon button, MoreHorizontal).
- Reverse-sync placeholder: a dashed-border strip below the table with "Delta" (olap dot), an inline arrow SVG, "PostgreSQL" (oltp dot), the sentence "Serve analytical results from PostgreSQL as read-only tables, for features, scores and reference data your application reads at request time.", a chip "Not available yet", and `BackingTag` SY-09. It is not clickable.

Rows with the seed data:

| Pipeline | Mode | Status | Freshness | Schedule | Tables |
|---|---|---|---|---|---|
| app / main, Delta v4182 | Continuous | healthy | 3.1 s behind | Target 5 s | 3 |
| app / staging, Delta v212 | Triggered | idle | As of 11 minutes ago | Every 15 minutes, next in 4 minutes | 3 |
| billing / main, Delta v69 | Snapshot | idle | As of today 02:00 | Every day, next Tomorrow 02:00 UTC | 4 |
| app / feature/loyalty-points, Delta v18 | Triggered | blocked | Stopped, as of yesterday 16:40 (red) | Manual | 3 |

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `StatusBadge`, `BackingTag`, `ConfirmDelete` | shared (`components/common.tsx`) | Header, state column, SY-01b / SY-09 markers, typed-name delete dialog |
| `Route` | shared (`components/sync-parts.tsx`) | Source-to-Delta label in the Pipeline column |
| `Button`, `Input`, `Table*`, `DropdownMenu*` | ui | Actions, filter, table, row menu |
| `freshness` | local (exported function in `Sync.tsx`) | Freshness text; also imported by `SyncDetail.tsx`, `Catalog.tsx`, `Home.tsx` |
| List toolbar (search input + count + tag) | inline, proposed `ListToolbar` | Filter row above the table |
| Bordered table card | inline, proposed `TableCard` | Same wrapper classes as Versions and Notebooks |
| Row actions menu | inline, proposed `RowActions` | Per-row "..." menu |
| Reverse-sync strip | inline, proposed `ComingSoonStrip` | SY-09 placeholder |

### Interactions and states

- Filter: case-insensitive substring match on the string "`{database name} {branch} {mode}`". There is no state filter (SCREENS.md SY-01 mentions one) and no sorting.
- No empty state: with zero pipelines or zero matches the table shows only its header.
- Row menu items: "Open" (navigate); "Run now" (hidden for continuous, disabled unless state is `idle`); "Pause" (disabled when `blocked`) or "Resume" when paused; separator; "Delete…" (destructive).
- "Run now": state becomes `running`, toast "Run started"; after 2500 ms state returns to `idle`, `lastSuccess` becomes "Just now" and `version` increases by 1.
- "Pause": state `paused`, toast "Pipeline paused". "Resume": state `healthy` (continuous) or `idle`, toast "Pipeline resumed".
- "Delete…" opens `ConfirmDelete` with kind "pipeline"; the name to type is the branch name only (two seed pipelines share the branch name `main`). Consequence text: "The pipeline stops and its change capture is retired. Versions already published stay available to the sessions and notebooks reading them." Confirm removes the pipeline and toasts "Pipeline deleted".
- All transitions are local store patches and timers.

### Data

- Store: `pipelines`, `setPipelines`, `databases` (for the database name).
- `Pipeline` (from `lib/data.ts`): `id: string`, `db: string` (database id), `branch: string`, `mode: 'snapshot' | 'triggered' | 'continuous'`, `state: 'healthy' | 'lagging' | 'idle' | 'running' | 'paused' | 'blocked' | 'starting'`, `everySeconds: number | null`, `freshnessMs: number`, `batchMs: number`, `storage: 'compact' | 'large'`, `tables: string[]` (`schema.name`), `created: string`, `revision: number`, `lastSuccess: string`, `nextRun: string | null`, `version: number`, `lagMs: number | null`, `sourceLsn`, `capturedLsn`, `publishedLsn: string`, `backlogBytes`, `spoolBytes`, `walBytes: number`, `blocked?: { title: string; detail: string }`.
- The state `lagging` is in the type and in `StatusBadge` tones but nothing in the prototype ever sets it.
- `freshness(p)` returns: "First copy in progress" (starting); for continuous "Paused, as of ..." / "Lag unknown" / "`{lagMs/1000}` s behind"; otherwise "As of `{lastSuccess lowercased}`".
- Hard-coded in JSX: the reverse-sync copy and "Not available yet".

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Sync pipeline per branch: create, list, show | SY-01 | live | | Untagged; the list itself |
| More than one incremental pipeline per installation | SY-01b | new | #264 | Tagged in the toolbar; the seed data has three incremental pipelines |
| Run history, run now, cancel a run | SY-04 | live | | "Run now" in the row menu; no cancel here |
| Pause, resume, reviewed full resync, delete | SY-07 | live | | Pause / Resume / Delete in the row menu |
| Blocked and pressure states | SY-08 | live | | Blocked row styling |
| Analytics to PostgreSQL sync | SY-09 | new | #269 | Tagged on the placeholder strip |

## New pipeline

- **Route:** `/sync/new` (example: `/sync/new`; accepts `?branch=<name>` to preselect a branch, used by Branches and the Table editor)
- **Screenshot:** ![New pipeline](../screenshots/sync-new.png)
- **Source:** `prototype/src/pages/SyncCreate.tsx` (`SyncCreate`)
- **Screen IDs:** SY-02 (SCREENS.md wizard); backing.ts SY-01 (create), SY-02a, SY-02b, SY-02c, SY-02d
- **Purpose:** A five-step wizard that picks a source branch, chooses tables, selects a sync mode and its settings, and creates the pipeline after an explicit resource acknowledgement.

### Structure

Padded page; the wizard is further constrained to `max-w-[1040px]`, centred. It does not use `PageHeader`.

- Heading "New pipeline" and sub-line "Publish a PostgreSQL branch as Delta tables."
- Stepper (ordered list, horizontal): "Source", "Tables", "Mode", "Settings", "Review", separated by chevrons. Each step is a button with a 22px numbered circle; completed steps show a check on a filled primary circle, the current step is bold with a primary outline, later steps are muted and disabled.
- Step body (min height 20rem):
  1. **Source**: two selects side by side (max width 2xl): "Database" (all databases) and "Branch" (branches of that database, monospace). Below, a bordered list titled "Checks on this branch" with four rows, each a green CheckCircle2 or red XCircle plus text:
     - "No pipeline exists on this branch yet" or, failing, "This branch already has a pipeline. A branch can have one."
     - "Compute is running" or "Compute is suspended; it will be woken to read the tables" (always passes)
     - "Change capture is available (logical decoding enabled)" (always passes)
     - "About 3,553,594 rows across 6 tables" (always passes; computed from the global `TABLES` list, the same for every branch)
  2. **Tables**: intro "Every column must map to a Delta type without losing information. Incremental modes also need a primary key on each table." with `BackingTag` SY-02b and SY-02c. An amber warning banner appears when a selected table has unsupported columns: "`{n}` selected table(s) have columns that cannot be synced. Leave them out to continue, or change the column type in PostgreSQL." Then a bordered list of all six tables; each row is a label with a checkbox, `schema.name` in monospace, "about `{rows}` rows, `{n}` columns", a wrap of column chips ("`name` `deltaType`"; unsupported columns are red and show the PostgreSQL type; the chip `title` is "`{pg}` becomes `{delta}`" or the reason), and a right-hand status "Ready" (green) or "`{n}` unsupported" (red). Unchecked rows are dimmed.
  3. **Mode**: `ModeCards`, three radio cards "Snapshot", "Triggered", "Continuous" (see Shared building blocks).
  4. **Settings**: line "Settings for `{mode}` sync. You can change these later without rebuilding the pipeline." then `ModeSettings`: "Schedule" select (snapshot, triggered) or "Freshness target, seconds" and "Minimum time between batches, seconds" number inputs (continuous), plus "Storage profile" select with `BackingTag` SY-02d.
  5. **Review**: a bordered definition list with rows "Pipeline" (`Route`), "Tables" (comma list, plus "(`{n}` left out)"), "Mode", "Freshness target" or "Schedule", "First run" ("Copies every selected table in full, then follows changes" or "... then waits for the next run"). For triggered and continuous modes an acknowledgement card follows: checkbox "I understand what this pipeline uses." with bullets: compute for the branch stays awake while change capture runs, including when paused; "Up to 512 MiB of change history and 512 MiB of write-ahead log are kept on disk."; "If history is lost, a full resync is needed, and you review it first."; and for continuous only "The freshness target is a goal, not a guarantee."
- Footer bar (top border): left outline button "Cancel" (step 1, returns to `/sync`) or "Back"; right primary button "Continue", or "Create pipeline" on the last step.

### Components

| Component | Kind | Used for |
|---|---|---|
| `BackingTag` | shared (`components/common.tsx`) | SY-02b, SY-02c on step 2 |
| `ModeCards`, `ModeSettings`, `MODES`, `Route`, type `SyncConfig` | shared (`components/sync-parts.tsx`) | Steps 3, 4, 5 |
| `Button`, `Checkbox`, `Label`, `Select*` | ui | Form controls |
| Stepper + footer | inline, proposed `WizardFrame` / `Stepper` | Same markup as `Import.tsx:143-151` |
| Prerequisite check list | inline, proposed `CheckList` | "Checks on this branch" |
| Table picker row with column chips | inline, proposed `TableSelectRow` / `ColumnTypeChip` | Step 2 |
| Warning banner | inline, proposed `Callout` | Unsupported-columns warning |
| Bordered key-value rows | inline, proposed `KeyValueList` (rows variant) | Review summary |
| Acknowledgement card | inline, proposed `AcknowledgeCheckbox` | Step 5 |

### Interactions and states

- Step gating ("Continue" / "Create pipeline" disabled otherwise): Source needs an existing branch with no pipeline; Tables needs at least one table and no selected table with unsupported columns; Mode always passes; Settings needs batch <= freshness and freshness between 1 and 300 s; Review needs the acknowledgement unless the mode is snapshot.
- Stepper buttons jump back to any earlier step; later steps are disabled.
- Defaults: database = the shell's current database; branch = `?branch` param, else the first branch of that database without a pipeline (with seed data: `pr-482`, which is suspended), else `main`. Changing the database resets the branch to `main`. Config defaults: continuous, schedule 3600 s, freshness 5000 ms, batch 500 ms, storage compact.
- Tables with unsupported columns start unchecked: `public.products` (jsonb), `public.events` (uuid, jsonb), `auth.sessions` (bytea). So the default selection is customers, orders, order_items, and the review reads "(3 left out)".
- "Create pipeline": appends a pipeline with a random id `pl_<8 hex>`, state `starting`, version 0, and navigates to `/sync/<id>`. A loading toast "Copying tables for the first time…" becomes "First version published" after 3500 ms, when the state becomes `healthy` (continuous) or `idle`, version 1, `lastSuccess` "Just now", and for scheduled modes `nextRun` "in 1 hour".
- In `ModeSettings`, a batch interval above the freshness target marks the input invalid and shows "Must not exceed the freshness target."
- The primary-key requirement in the step 2 copy is not enforced: `noKey` is computed per table but never read.

### Data

- Store: `databases`, `branches`, `pipelines`, `setPipelines`, `db` (current database).
- `TABLES` (`TableDef`: `schema`, `name`, `rows`, `sizeKb`, `columns: { name, type, nullable, pk?, default?, fk? }[]`, `indexes`, `constraints`, `comment?`), `deltaType(pgType)` returning `{ delta: string | null; why?: string }`, `fmtN`, `fmtEvery`.
- `Branch` fields read: `db`, `name`, `id`, `state`, `lsn` (copied into the new pipeline's three LSN fields).
- `SyncConfig` = `Pick<Pipeline, 'mode' | 'everySeconds' | 'freshnessMs' | 'batchMs' | 'storage'>`.
- Hard-coded: `STEPS`, the four check texts, the acknowledgement bullets (512 MiB figures), `created: '2026-10-09'` on the new pipeline, the 3500 ms bootstrap.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Sync pipeline per branch: create, list, show | SY-01 | live | | Untagged; the wizard's outcome |
| Snapshot, triggered and continuous modes with schedule, freshness and batch settings | SY-02a | live | | Untagged; steps 3 and 4 |
| Choose which tables a pipeline syncs | SY-02b | new | #265 | Tagged on step 2; today sync covers the whole branch |
| Sync columns of type uuid, jsonb, bytea, float and arrays | SY-02c | new | #266 | Tagged on step 2 |
| Storage profile and byte and time budgets | SY-02d | api | | Tagged on "Storage profile" inside `ModeSettings`; budgets are not editable anywhere |

## Pipeline detail (frame)

Common to the four tab pages below.

- **Route:** `/sync/:id` and `/sync/:id/:tab` where tab is `overview` (default), `runs`, `tables`, `settings`
- **Source:** `prototype/src/pages/SyncDetail.tsx` (`SyncDetail`, default export; local `Flow`, `Overview`, `Runs`, `Tables`, `Settings`)
- **Screen IDs:** SY-07 (lifecycle actions), SY-08 (blocked banner)

Structure (padded page, no `PageHeader`):

- Header row. Left: `h1` "`{database}` / `{branch}`" (branch in monospace) with a `StatusBadge` for the state, then an inline definition list: "Mode", "Freshness target" (continuous) or "Schedule", "Tables", "Created", "Revision". Right: action buttons.
  - "Run now" (outline, RefreshCw; hidden for continuous; disabled unless `idle`; reads "Running" with a spinning icon while running).
  - "Pause" (outline; disabled when `blocked` or `starting`) or "Resume" (primary) when paused.
  - More menu (outline icon button, aria-label "More actions"): "View source branch" (goes to `/branches`), "Full resync…" (hidden for snapshot), separator, "Delete…" (destructive).
- Blocked banner (only when `p.blocked` exists, i.e. `pl_3d9e7741`): red-tinted box with AlertOctagon, the title "The source schema changed", the detail paragraph, and a "Review resync" button.
- Tab strip (`Tabs`, `TabsList variant="line"`, full width, left-aligned): "Overview", "Runs", "Tables", "Settings". Changing tab navigates to `/sync/:id/:tab`.

Interactions and states shared by all tabs:

- Unknown pipeline id redirects to `/sync`. An unknown tab segment renders the header and tab strip with no panel.
- "Run now": state `running`, toast "Run started"; after 2500 ms `idle`, `lastSuccess` "Just now", `version + 1`, `backlogBytes` 0.
- "Pause": state `paused`, toast "Paused after the current batch". "Resume": `healthy` / `idle`, toast "Pipeline resumed".
- Resync dialog (`Dialog`), opened from the banner, the More menu or the Settings tab. Title "Resync `{db}` / `{branch}` in full?", description "Review what happens before approving.", four bullets (captured history of `{spoolBytes}` is discarded; "All `{n}` tables are copied again in full. Expect about 3 minutes for this branch."; the current version stays readable; schema changes are picked up), buttons "Cancel" and "Approve resync". Approving sets state `starting`, clears `blocked`, zeroes backlog, spool and WAL, bumps `revision`; loading toast "Resync started. Copying tables again…" becomes "Resync complete. New version published." after 3500 ms with `version + 1`.
- Delete: `ConfirmDelete` (kind "pipeline", name = branch) navigates to `/sync`, removes the pipeline, toasts "Pipeline deleted".
- Data: store `pipelines`, `setPipelines`, `databases`; `Pipeline` shape as in Pipelines. "Expect about 3 minutes" is hard-coded.

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Pause, resume, reviewed full resync, delete | SY-07 | live | | Untagged; header actions and dialogs |
| Blocked and pressure states | SY-08 | live | | Untagged; banner. Only "source schema changed" is modelled; history lost, source asleep and unknown outcome from SCREENS.md are not |

## Pipeline detail: Overview

- **Route:** `/sync/:id`, `/sync/:id/overview` (example: `/sync/pl_7c41e0a2/overview`; `/sync/pl_3d9e7741/overview` shows the blocked banner and a budget under pressure; `/sync/pl_e80c2f17/overview` shows the snapshot variant)
- **Screenshot:** ![Pipeline detail: Overview](../screenshots/sync-pl_7c41e0a2-overview.png)
- **Source:** `prototype/src/pages/SyncDetail.tsx` (`SyncDetail`; local `Overview`, `Flow`)
- **Screen IDs:** SY-03 (SCREENS.md); backing.ts SY-03a, SY-03b, SY-08
- **Purpose:** Show how far the Delta tables are behind PostgreSQL right now, where the change stream stands, how much of the capture budgets is used, and the recent trend.

### Structure

Inside the frame, one column with 2rem gaps:

- Flow panel (bordered, muted background):
  - Headline: "`{lag}` s behind PostgreSQL" for a running continuous pipeline, with "target `{n}` s" and "Observed just now. Lag is measured, not promised."; "First copy in progress" while starting; otherwise "As of `{lastSuccess}`".
  - Diagram, left to right (horizontally scrollable), incremental modes: node "PostgreSQL" (oltp accent, Database icon; "`db` / `branch`"; "at `{sourceLsn}`") - edge "Capture" ("`{bytes}` to read" or "caught up") - node "Captured changes" (Layers icon; "`{backlog}` waiting"; "to `{capturedLsn}`") - edge "Apply continuously" or "Apply on each run" ("every `{batch}` s or more", "next `{nextRun}`", "manual" or "stopped") - node "Delta tables" (olap accent; "Version `{n}`" or "Not published yet"; "as of `{publishedLsn}`").
  - Snapshot mode has two nodes and one edge: "PostgreSQL" - "Full copy each run" ("next `{nextRun}`" or "manual") - "Delta tables".
  - Nodes are 13rem cards with a 3px inset left accent. Edges are a hairline with an oltp-to-olap gradient and a chevron; a dimmed edge (pipeline blocked or paused) loses the gradient.
- Incremental modes only: a four-column strip (two columns below `lg`): `Stat` "Oldest unpublished change", `Stat` "Waiting to publish" (sub "captured, not yet in Delta"), `Budget` "Change history on disk", `Budget` "Write-ahead log kept". Then a bordered notice with a Coffee icon: "Change capture keeps the compute for `{branch}` awake, so idle suspend does not apply to this branch while the pipeline exists. Pausing stops publishing, not capture."
- Two `MetricChart` panels side by side (`lg`): a line chart "Lag behind PostgreSQL, last hour" (continuous, with a dashed target line and "target `{n}` s" legend) or "Age of published data, last hour" (other modes), value = `freshness(p)`, unit " s"; and an area chart "Rows published per second, last hour", value "50 rows/s" (continuous) or "Between runs". Both carry `BackingTag` SY-03b.

Seed values for `pl_7c41e0a2`: headline "3.1 s behind PostgreSQL", "984 B to read", "180 KiB waiting", "every 0.5 s or more", "Version 4,182"; stats "3.1 s" (sub "target 5 s"), "180 KiB", "240 KiB" and "350 KiB" each "of 512.0 MiB".

### Components

| Component | Kind | Used for |
|---|---|---|
| `Stat`, `BackingTag` | shared (`components/common.tsx`) | Figures, SY-03b markers |
| `Budget` | shared (`components/sync-parts.tsx`) | Spool and WAL usage against 512 MiB |
| `MetricChart`, `timeAxis` | shared (`components/charts.tsx`) | Lag and throughput charts (Recharts) |
| `Flow` (with inner `Node` and `Link`) | local (`Flow`) | Source to capture to apply to Delta diagram |
| `Overview` | local (`Overview`) | Tab body |
| Neutral notice with icon | inline, proposed `Callout` | "keeps the compute awake" note |

### Interactions and states

- Nothing on this tab is interactive apart from chart tooltips.
- State-dependent rendering: `starting` (headline "First copy in progress", Delta node "Not published yet"); `blocked` ("Oldest unpublished change" reads "Stopped" with "nothing published since ...", both edges are dimmed and the Apply edge reads "stopped"); `paused` (Apply edge dimmed and "stopped"); `Budget` at or above 80% turns red and reads "`{pct}`% of 512.0 MiB: under pressure" (`pl_3d9e7741` spool is at 86%).
- For a triggered pipeline with no lag reading, "Oldest unpublished change" shows the literal "11 min" when there is backlog, else "None".

### Data

- `Pipeline` fields: `mode`, `state`, `lagMs`, `freshnessMs`, `batchMs`, `lastSuccess`, `nextRun`, `version`, the three LSN strings, `backlogBytes`, `spoolBytes`, `walBytes`, `branch`.
- "to read" is the difference of the low words of `sourceLsn` and `capturedLsn`, formatted with `fmtBytes`.
- Chart data: 48 points over "1h" from `series()` (deterministic pseudo-random), not from any pipeline history. For a blocked non-continuous pipeline the lag series is a rising ramp from 74000.
- Hard-coded: "50 rows/s", "11 min", "Observed just now. Lag is measured, not promised.", the `BUDGET` constant (512 MiB), the 80% pressure mark.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Freshness, lag, log positions, backlog and budgets (current values) | SY-03a | live | | Untagged; flow panel and stat strip |
| Lag and throughput history over time | SY-03b | new | #267 | Tagged on both charts |
| Blocked and pressure states | SY-08 | live | | Untagged; pressure state of `Budget` |

## Pipeline detail: Runs

- **Route:** `/sync/:id/runs` (example: `/sync/pl_7c41e0a2/runs`)
- **Screenshot:** ![Pipeline detail: Runs](../screenshots/sync-pl_7c41e0a2-runs.png)
- **Source:** `prototype/src/pages/SyncDetail.tsx` (`SyncDetail`; local `Runs`)
- **Screen IDs:** SY-04
- **Purpose:** Read the run history of a pipeline: what started each run, how long it took, what it published.

### Structure

Inside the frame:

- `Section` "Runs" (flush). Description for continuous: "Continuous pipelines publish in small batches. Each batch that changed data is one run."; otherwise "Each run publishes one new version. Readers keep the version they opened until they ask for a newer one."
- Table, 14 rows. Columns: "Run" (id, monospace, muted), "Started by" ("Continuous", "Schedule", "Manual", "Bootstrap"), "Started", "Duration" (right; "`{s}` s" or "`{m}` m `{s}` s"), "Status" (`StatusBadge` succeeded / cancelled / failed, with a red error line under a failed run), "Rows changed" (right; blank when 0), "Published" (olap dot + "Version `{n}`", or muted "Nothing"), "Up to position" (LSN, monospace).

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section`, `StatusBadge` | shared (`components/common.tsx`) | Titled flush card, run state |
| `Table*` | ui | Run table |
| `Runs` | local (`Runs`) | Tab body |
| Version reference (olap dot + "Version n") | inline, proposed `VersionRef` | "Published" column |

### Interactions and states

- Read-only. There is no run detail, cancel, paging or filter (SCREENS.md SY-04 lists run detail and cancel).
- The seventh row is always `cancelled`; the first row is `failed` with "Source schema changed: customers.loyalty_points" when the pipeline is blocked; the last row is always the "Bootstrap" run (184 s, 709,722 rows).

### Data

- `runsFor(p)` generates the rows from the pipeline's `version`, `mode`, `state`, `publishedLsn`.
- `SyncRun`: `id: string`, `trigger: string`, `started: string`, `seconds: number`, `state: string`, `rows: number`, `version: number | null`, `lsn: string`, `error?: string`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Run history, run now, cancel a run | SY-04 | live | | Untagged. Cancel is not in the prototype; "Run now" lives in the frame header |

## Pipeline detail: Tables

- **Route:** `/sync/:id/tables` (example: `/sync/pl_7c41e0a2/tables`)
- **Screenshot:** ![Pipeline detail: Tables](../screenshots/sync-pl_7c41e0a2-tables.png)
- **Source:** `prototype/src/pages/SyncDetail.tsx` (`SyncDetail`; local `Tables`)
- **Screen IDs:** SY-05
- **Purpose:** See which tables the pipeline publishes and how each PostgreSQL column maps to a Delta column.

### Structure

Inside the frame:

- `Section` "Tables" (flush) with `BackingTag` SY-05 and description "What each PostgreSQL table becomes in Delta. Types are mapped without losing information, or the table is not synced."
- One accordion row per entry of `p.tables`: chevron (rotates when open), `schema.name` in monospace, right-aligned "about `{rows}` rows", and a fixed-width "last change seconds ago" (continuous) or "last change `{lastSuccess}`".
- Expanded panel (muted background): a three-column grid headed "PostgreSQL column" and "Delta column"; each line is "`name` `pgType`" (type in the oltp colour), a small chevron, "`name` `deltaType`" (olap colour) or "not synced".

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section`, `BackingTag` | shared (`components/common.tsx`) | Card and SY-05 marker |
| `Tables` | local (`Tables`) | Tab body |
| Accordion row with type-mapping grid | inline, proposed `TypeMappingTable` inside a `DisclosureRow` | Per-table mapping |

### Interactions and states

- Single-open accordion; the first table starts open; clicking an open row closes it.
- For tables not present in `TABLES` (all four tables of the billing pipeline `pl_e80c2f17`) the row count falls back to the literal "about 1,204,000 rows" and expanding shows nothing.

### Data

- `p.tables`, `p.mode`, `p.lastSuccess`; `TABLES` for row counts and columns; `deltaType()` for the mapping.
- Hard-coded: "seconds ago", the fallback row count. There is no per-table "last change" value; the text is derived from the pipeline.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Per-table row counts and last change | SY-05 | new | #268 | Tagged on the section title |

## Pipeline detail: Settings

- **Route:** `/sync/:id/settings` (example: `/sync/pl_7c41e0a2/settings`)
- **Screenshot:** ![Pipeline detail: Settings](../screenshots/sync-pl_7c41e0a2-settings.png)
- **Source:** `prototype/src/pages/SyncDetail.tsx` (`SyncDetail`; local `Settings`)
- **Screen IDs:** SY-06 (SCREENS.md only; no backing.ts entry), SY-02a, SY-02d, SY-07
- **Purpose:** Change a pipeline's mode and mode-specific settings, start a reviewed resync, or delete it.

### Structure

Inside the frame, three `Section` cards stacked:

- "Mode": description "Switching between triggered and continuous keeps the captured history. Switching to or from snapshot starts a new first copy."; body `ModeCards`.
- "Settings": header action "Save changes" (small primary); body `ModeSettings` (same fields as wizard step 4, including the SY-02d tag on "Storage profile").
- "Danger zone": divided rows, each with a title, a muted sentence and a button on the right:
  - "Full resync" / "Discard captured history and copy every table again. Readers keep the current version until the new copy is published." / outline "Review resync" (hidden for snapshot).
  - "Delete this pipeline" / "Stops publishing and retires change capture. Published versions stay available to their readers." / destructive "Delete pipeline".

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section` | shared (`components/common.tsx`) | Three cards |
| `ModeCards`, `ModeSettings`, type `SyncConfig` | shared (`components/sync-parts.tsx`) | Mode and settings forms |
| `Button` | ui | Save and danger actions |
| `Settings` | local (`Settings`) | Tab body; draft state |
| Danger rows | inline, proposed `DangerZone` / `DangerRow` | Resync and delete rows (same pattern at `DatabaseAdmin.tsx:142`) |

### Interactions and states

- The form edits a local draft. "Save changes" is disabled until the draft differs from the pipeline, and while batch > freshness.
- Saving patches the pipeline with the draft, sets `everySeconds` to null for continuous, bumps `revision`, forces state to `healthy` (continuous) or `idle` and `lagMs` to 2800 or null. Toast "Settings saved", or "Saved. A new first copy has started." when the change crosses the snapshot boundary. No first copy is actually simulated.
- Saving on a blocked or paused pipeline therefore silently un-blocks or un-pauses it, while the blocked banner stays (the `blocked` object is not cleared).
- `Settings` is keyed by `p.revision`, so the draft resets after save or resync.
- "Review resync" and "Delete pipeline" open the frame's dialogs.

### Data

- Draft `SyncConfig` from `p.mode`, `p.everySeconds`, `p.freshnessMs`, `p.batchMs`, `p.storage`.
- Hard-coded in `ModeSettings`: the schedule options ("Manual only", "Every 5 minutes", "Every 15 minutes", "Every hour", "Every 6 hours", "Every day") and storage options ("Compact", "Large").

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Snapshot, triggered and continuous modes with schedule, freshness and batch settings | SY-02a | live | | Untagged |
| Storage profile and byte and time budgets | SY-02d | api | | Tagged on "Storage profile" |
| Pause, resume, reviewed full resync, delete | SY-07 | live | | Untagged; danger zone |

---

**Group 2 of 4: Analytics**

The Analytics sidebar group also contains "Spark SQL" (`/analytics/sql`, full-bleed, `SqlEditor` with `engine="spark"`); see the SQL editor chapter. `/analytics` redirects to it. "Query" buttons on the pages below link there.

## Versions

- **Route:** `/analytics/versions` (example: `/analytics/versions`)
- **Screenshot:** ![Versions](../screenshots/analytics-versions.png)
- **Source:** `prototype/src/pages/Analytics.tsx` (`Versions`; local `PipelinePicker`)
- **Screen IDs:** AN-02, AN-04 (SCREENS.md, the detail sheet); backing.ts AN-02a, AN-02b, AN-02c, and AN-01b by implication
- **Purpose:** Browse the published versions of one pipeline's analytical tables, see who reads each, pin versions and clean up old ones.

### Structure

Padded page.

- `PageHeader`: title "Versions"; description "Every sync run publishes a complete, unchanging version of the analytical tables. Queries and notebooks read one version from start to finish, so a result can always be reproduced."; actions: `PipelinePicker` (select, 18rem, aria-label "Source", options "`db` / `branch`") and outline button "Clean up" (Trash2).
- Context line: `Route` for the selected pipeline (with current version), "`{version}` versions published since `{created}`", `BackingTag` AN-02a.
- Table in a bordered card, 14 rows (the most recent). Columns:
  - "Version": button with olap dot and number (opens the detail sheet); a "latest" chip on the newest row; a Pin icon when pinned.
  - "Published"; "Produced by" ("Continuous sync", "Scheduled run", "Manual run", "Nightly snapshot"); "PostgreSQL position" (LSN, monospace).
  - "Rows changed" (right) with a compact `BackingTag` AN-02c in the header.
  - "Read by": session owners holding that version, reduced to the part before ": " (for example "Notebook"), or muted "Nobody".
  - Actions (11rem): ghost "Query" (Sparkles, link to `/analytics/sql`) and a pin toggle icon button (title "Pin: keep this version through clean-up" or "Unpin").
- Footnote: "Showing the `{n}` most recent. A version in use by a session, or pinned, is never removed by clean-up." with `BackingTag` AN-02b.

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `BackingTag` | shared (`components/common.tsx`) | Header, AN-02a/b/c markers |
| `Route` | shared (`components/sync-parts.tsx`) | Context line |
| `Button`, `Select*`, `Table*`, `Sheet*`, `Dialog*`, `Label` | ui | Controls, detail sheet, clean-up dialog |
| `PipelinePicker` | local (`PipelinePicker`) | Source select; also used in the Sessions dialog |
| Version reference (olap dot, number, "latest" chip, pin) | inline, proposed `VersionRef` | Version column, sheet title |
| Bordered table card | inline, proposed `TableCard` | Table wrapper |
| Definition grid | inline, proposed `KeyValueList` (grid variant) | Sheet facts |
| Table with expandable column list | inline, proposed `TableSchemaList` | "Tables in this version" |

### Interactions and states

- No pipelines: only a `PageHeader` renders, with description "Nothing is synced yet. Create a pipeline to publish a first version." ("Create a pipeline" links to `/sync/new`).
- Pipeline picker switches the whole page; default is the first pipeline. The pinned set (initially `{4169}`) is one local set shared across pipelines, not per pipeline.
- Version detail sheet (right side, max width lg): title "Version `{n}`"; description "`{db}` / `{branch}`, published `{when}`"; facts "Produced by", "Contains PostgreSQL up to", "Rows changed" ("`{n}` since version `{n-1}`"), "Format" ("Delta Lake on Parquet, readable by any Delta reader"), "Read by" (full session owners or "Nobody right now"); "Tables in this version" as native `details` rows (table key, row count; expands to column name + Delta type); primary button "Query this version" linking to `/analytics/sql`. The link does not carry the version.
- Pin toggle: adds or removes the version from the local set; no toast.
- Clean-up dialog: title "Clean up old versions"; description "Removes the files of versions nobody needs. Pinned versions and versions in use are always kept."; select "Keep the most recent" with "2 versions", "5 versions", "10 versions"; note "`{pinned}` pinned and `{sessions}` in use will be kept as well."; buttons "Cancel" and "Remove old versions" (toast "Old versions removed").
- Clean-up is a view filter: the table keeps the first N rows plus pinned and in-use versions. Changing the select filters the table immediately, before confirming; "Cancel" resets to showing all, which also undoes an earlier clean-up. `removable` is computed but has no visible effect (dead code).

### Data

- Store: `pipelines`, `databases`, `sessions`.
- `versionsFor(p, count = 14)` generates `Version`: `n: number`, `published: string`, `lsn: string`, `by: string`, `rowsChanged: number`, `sizeMb: number`, `tables: number`, `readers: number`. The page uses `n`, `published`, `lsn`, `by`, `rowsChanged`; size is not shown although SCREENS.md AN-02 lists it.
- Readers come from `sessions` filtered by `pipeline` and `version`.
- `TABLES` and `deltaType()` for the sheet's table list.
- Hard-coded: initial pinned version 4169, the "Format" text, keep-count options.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Version history per branch | AN-02a | api | | Tagged on the context line |
| Pin a version and clean up old ones | AN-02b | api | | Tagged on the footnote |
| Version size and rows changed | AN-02c | new | #271 | Compact tag in the "Rows changed" header |
| Query a chosen older version | AN-01b | api | | Untagged; "Query" and "Query this version" link to the Spark editor without passing a version |

## Sessions

- **Route:** `/analytics/sessions` (example: `/analytics/sessions`)
- **Screenshot:** ![Sessions](../screenshots/analytics-sessions.png)
- **Source:** `prototype/src/pages/Analytics.tsx` (`Sessions`)
- **Screen IDs:** AN-03 (SCREENS.md); backing.ts AN-03a, AN-03b, AN-03c
- **Purpose:** See which Spark sessions hold the installation's two analytical slots, close one, or open a new one.

### Structure

Padded page.

- `PageHeader`: title "Sessions"; description "A session is a running Spark engine reading one version. SQL tabs, notebooks and the command-line shell each open their own, and they share this installation's capacity."; action "Open session" (Plus).
- Capacity block (max width xl): label "Capacity", right-aligned "`{used}` of 2 slots in use", a row of `SLOTS` equal segments (filled olap for used, muted for free), and the note "A compact session takes one slot and an analytical session takes two. When capacity is full, new sessions are refused until one closes."
- `Section` "Open sessions" (flush) with `BackingTag` AN-03c. Table columns: "Opened by" (owner in medium weight, session id in monospace below), "Reading" (`Route` with the session's version; below it "`{n}` newer versions exist. This session keeps the one it opened." when behind), "Compute" (profile and "(1 slot)" / "(2 slots)"; the cell has the CSS `capitalize` transform), "Status" (`StatusBadge`; `ready` is shown as "idle"), "Started", "Expires" ("in `{n}` min"), and a ghost "Close" button (X).
- Footnote: "Sessions close after 15 minutes, or two minutes after the tab that opened them goes away. Closing a session cancels its running query."

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `StatusBadge`, `BackingTag` | shared (`components/common.tsx`) | Header, table card, state, AN-03b/c markers |
| `Route` | shared (`components/sync-parts.tsx`) | "Reading" column |
| `Button`, `Table*`, `Dialog*`, `Label`, `Select*` | ui | Table, open dialog |
| `PipelinePicker` | local (`PipelinePicker`) | "Source" in the dialog |
| Slot capacity meter | inline, proposed `SlotMeter` | Capacity block |
| In-card empty message | inline, proposed `SectionEmpty` | "No sessions are open..." |

### Interactions and states

- Empty state inside the section: "No sessions are open. One starts when you run a Spark query or start a notebook kernel."
- "Close": removes the session from the store, toast "Session closed". It does not update a notebook that owned the session; that notebook keeps showing a running kernel.
- "Open session" dialog: title "Open a session"; description "Starts a Spark engine on the latest version, ready for queries."; "Source" (`PipelinePicker`); "Compute" with `BackingTag` AN-03b, options "Compact, 1 slot" and "Analytical, 2 slots"; when capacity is short a red line "Not enough capacity: this needs `{n}` slot(s) and `{free}` is/are free. Close a session first."; buttons "Cancel" and "Open session" (disabled without capacity or source).
- Opening adds a session owned by "SQL editor: new tab" (`ownerKind: 'sql'`) on the pipeline's latest version, state `starting`, becoming `ready` after 1400 ms, and navigates to `/analytics/sql`.
- A session for a deleted pipeline shows `Route` with an empty database and branch "deleted pipeline".

### Data

- Store: `sessions`, `setSessions`, `pipelines`, `databases`.
- `Session`: `id: string`, `owner: string`, `ownerKind: 'sql' | 'notebook' | 'cli'`, `pipeline: string`, `version: number`, `profile: 'compact' | 'analytical'`, `state: 'starting' | 'ready' | 'busy'`, `started: string`, `expiresMin: number`.
- `SLOTS = 2`; `slotsOf(s)` is 2 for analytical, else 1.
- Seed: one session, `ses_41c9aa07`, "Notebook: revenue-exploration.ipynb", version 4169 of `pl_7c41e0a2`, compact, ready, started 13:52, expires in 9 min (13 newer versions exist).
- Hard-coded on a new session: `started: '14:05'`, `expiresMin: 15`, the owner label.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Sessions: open, list, close, cancel; shared capacity | AN-03a | live | | Untagged; table, capacity meter, open and close |
| Compute profile per session | AN-03b | api | | Tagged on "Compute" in the dialog |
| Show what owns each session | AN-03c | new | #272 | Tagged on the section title ("Opened by" column) |

---

**Group 3 of 4: Notebooks**

## Notebooks

- **Route:** `/notebooks` (example: `/notebooks`; `/notebooks?new=1` creates a notebook on mount and redirects to its editor)
- **Screenshot:** ![Notebooks](../screenshots/notebooks.png)
- **Source:** `prototype/src/pages/Notebooks.tsx` (`Notebooks`, default export)
- **Screen IDs:** NB-01, NB-01b; NB-03 (stop kernel from the row menu)
- **Purpose:** List the project's `.ipynb` files with their kernel state and the data version each reads, and create, duplicate, download, stop or delete one.

### Structure

Padded page.

- `PageHeader`: title "Notebooks"; description "Jupyter notebooks that belong to this project. Each one runs Python with a Spark session already connected to your synced tables."; actions: outline "Environment" (Package; link to `/notebooks/environment`), outline "Upload" (Upload icon), primary "New notebook" (Plus).
- Toolbar row: search input (placeholder "Filter notebooks"), "`{n}` notebooks, `{m}` running", `BackingTag` NB-01b.
- Table in a bordered card. Columns: "Name" (FileText icon in olap colour + file name, link to the editor), "Kernel" (`StatusBadge`), "Reading" (olap dot + "version `{n}` of `{db}` / `{branch}`", or muted "No kernel"), "Last saved", "Cells" (right), row actions menu.
- Footnote: "A running kernel holds one of the installation's two analytical slots until it is stopped or expires."

Seed rows: `revenue-exploration.ipynb` (Running, version 4,169 of app / main, 12 minutes ago, 7 cells); `churn-features.ipynb` (Idle, No kernel, Yesterday, 3); `getting-started.ipynb` (Idle, No kernel, Sep 30, 2).

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `StatusBadge`, `BackingTag`, `ConfirmDelete` | shared (`components/common.tsx`) | Header, kernel column, NB-01b marker, delete dialog |
| `Button`, `Input`, `Table*`, `DropdownMenu*` | ui | Controls |
| List toolbar | inline, proposed `ListToolbar` | Filter row (same markup as Pipelines) |
| Bordered table card | inline, proposed `TableCard` | Table wrapper |
| Row actions menu | inline, proposed `RowActions` | Per-row menu |

### Interactions and states

- Filter: case-insensitive substring on the file name. No empty state.
- Kernel column mapping: `stopped` is shown as "idle" (hollow dot), `idle` as "running" (green dot), `starting` and `busy` as themselves (`busy` has no tone and renders muted).
- "New notebook": creates "Untitled.ipynb" (then "Untitled1.ipynb", ...) with one empty code cell and navigates to it. The `?new` path does the same from a mount effect; `main.tsx` wraps the app in `StrictMode`, so in a development build that effect runs twice and can append two notebooks with the same name.
- "Upload": toast "Upload a .ipynb file (simulated)"; nothing is added.
- Row menu: "Open"; "Duplicate" (adds `<name>-copy.ipynb` with a stopped kernel, toast "Created `<name>`"; if the copy already exists nothing is added but the toast still shows); "Download" (toast "Downloaded `<name>` (simulated)"); "Stop kernel" (Square; disabled when stopped; removes the notebook's session, sets the kernel to stopped, toast "Kernel stopped"); separator; "Delete…".
- Delete: `ConfirmDelete` kind "notebook", name = file name, consequence "The file is removed from the project and its kernel is stopped. This cannot be undone."; removes the notebook and its session, toast "Notebook deleted".

### Data

- Store: `notebooks`, `setNotebooks`, `setSessions`, `pipelines`, `databases`.
- `Notebook` (`lib/notebooks.ts`): `name: string`, `modified: string`, `cells: Cell[]`, `dirty: boolean`, `kernel: 'stopped' | 'starting' | 'idle' | 'busy'`, `version: number | null`, `session?: string`, `execCount: number`, `envStale?: boolean` (never read).
- The "Reading" text always names pipeline `pl_7c41e0a2` (hard-coded id, falling back to the first pipeline); a notebook does not record which pipeline it reads.
- There are no folders; the list is flat.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Notebook files: list, new, rename, save a copy, download | NB-01 | live | | Untagged; list, new, download (rename and save-a-copy are in the editor) |
| Folders, upload, duplicate and delete | NB-01b | new | #275 | Tagged in the toolbar; upload, duplicate and delete are present, folders are not |
| Kernel: start, stop, restart, interrupt, reconnect, restart on the latest version | NB-03 | live | | Untagged; "Stop kernel" only |

## Python environment

- **Route:** `/notebooks/environment` (example: `/notebooks/environment`)
- **Screenshot:** ![Python environment](../screenshots/notebooks-environment.png)
- **Source:** `prototype/src/pages/Notebooks.tsx` (`Environment`)
- **Screen IDs:** backing.ts NB-06; SCREENS.md NB-06 "Environments list" and NB-07 "Environment detail" (there is one environment, so both collapse into this page)
- **Purpose:** Declare the Python packages notebooks can import, prepare the change, and see which running kernels still use the previous environment.

### Structure

Padded page.

- `PageHeader`: title "Python environment"; description "The packages every notebook in this project can import. Changes are prepared first, then picked up by a kernel when it restarts, so running work is never changed underneath you."; action outline "Back to notebooks".
- Stat strip, four `Stat` figures (two columns below `lg`): "State" ("Ready", "Preparation needed", "Preparing", or "Prepared, not yet in use", with a matching sub-line), "Python" ("3.12.6", "Bundled with this installation"), "Packages" (count with a prepared version; "`{n}` declared, the rest are dependencies"), "Kernels using it" (count; "On the current environment", "On the previous environment" or "None running").
- Two-column grid (3fr / 2fr at `lg`):
  - Left: `Section` "Packages" (flush), description "Declared packages are yours to change. Runtime packages come with the installation.", header action "Prepare changes". Inside: an add form (label "Add a package", monospace input with placeholder "polars or scikit-learn==1.5.2", outline "Add" button) and a table with columns "Package" (name, plus a "runtime" label), "Declared" (spec, or "to be removed"), "Prepared" (version, or amber "Not prepared"), "In running kernels" (version, or muted "After restart"), and a remove (X) icon button for non-runtime rows.
  - Right, stacked: `Section` "How packages are fetched" (a `Switch` "Offline packages only" with explanatory text, then outline buttons "Import offline bundle" and "Export offline bundle"); `Section` "Kernels" (flush list of running notebooks, each a link with "Restart to adopt" in amber or a green "Current"); `Section` "History" (flush list of rows: time, action in medium weight, detail).

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Stat`, `Section` | shared (`components/common.tsx`) | Header, figures, cards |
| `Button`, `Input`, `Label`, `Switch`, `Table*` | ui | Form, toggle, package table |
| Add-inline form above a table | inline, proposed `InlineAddForm` | "Add a package" |
| Three-state version cells (declared / prepared / running) | inline, proposed `PackageTable` | Packages table |
| Switch with title and description | inline, proposed `SwitchField` | "Offline packages only" |
| Timestamped log list | inline, proposed `EventList` | "History" |
| In-card empty message | inline, proposed `SectionEmpty` | "No kernels are running..." |

### Interactions and states

- Add: the input must match `name` optionally followed by a version specifier (`==`, `>=`, `<=`, `~=`, `>`, `<`) and must not duplicate an existing name; otherwise "Add" is disabled. The new row has spec = the specifier or "latest", "Not prepared", "After restart".
- Remove (X): an unprepared package is dropped; a prepared one is marked "to be removed" and its row dims. Runtime packages (`pyspark`, `pysail`, `ipykernel`) have no remove button.
- "Prepare changes": enabled when something is unprepared or marked for removal. The button shows a spinner and "Preparing" for 2600 ms; then added packages get a version (from a small local table: polars 1.9.0, scikit-learn 1.5.2, seaborn 0.13.2, requests 2.32.3, duckdb 1.1.1, anything else 1.0.0), removed packages lose their prepared version (or disappear if no kernel runs them), a "Prepared" entry dated "Today 14:06" is added to History, and a toast "Environment prepared" with description "Restart a kernel to use it." appears.
- State figure: "Preparing" while busy; "Preparation needed" with "`{n}` change(s) to prepare"; "Prepared, not yet in use" when prepared differs from running; else "Ready" with "Lock file matches the declaration".
- Adoption is not a button on this page: a kernel adopts the prepared environment when it starts or restarts in the editor (`startKernel` copies `prepared` into `running`). The editor's context bar then shows "The environment changed. Restart to use it." until that happens.
- "Offline packages only" switch: local state only; changes the explanatory sentence. "Import offline bundle": toast "Import an offline bundle from an absolute path (simulated)". "Export offline bundle": toast "Bundle exported (simulated)".
- "Kernels" empty state: "No kernels are running. The next one to start uses the prepared environment."

### Data

- Store: `packages`, `setPackages`, `notebooks`.
- `Package`: `name: string`, `spec: string` (a specifier, "bundled", "latest" or the sentinel "remove"), `prepared: string | null`, `running: string | null`, `runtime?: boolean`.
- Seed `PACKAGES`: pyspark 4.0.1, pysail 0.7.1, ipykernel 6.29.5 (runtime); pandas 2.2.3, pyarrow 17.0.0, matplotlib 3.9.2, numpy 2.1.1.
- Local state: the History log (two seed entries: "Oct 7, 10:12 / Prepared / matplotlib 3.9.1 to 3.9.2", "Sep 30, 13:05 / Initialised / base template, 4 packages"), the offline switch (default on).
- Hard-coded: "3.12.6", the version lookup table, "Today 14:06".

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Python environment: add and remove packages, prepare, adopt, offline bundles | NB-06 | live | | Untagged (no `BackingTag` on this page) |

## Notebook editor

- **Route:** `/notebooks/:name` (example: `/notebooks/revenue-exploration.ipynb`; the other seed names are `churn-features.ipynb` and `getting-started.ipynb`. None of the seed names needs URL-encoding; the shell breadcrumb decodes the segment, the page itself matches the raw param)
- **Screenshot:** ![Notebook editor](../screenshots/notebooks-revenue-exploration.ipynb.png)
- **Source:** `prototype/src/pages/NotebookEditor.tsx` (`NotebookEditor`; local `Tool`)
- **Screen IDs:** SCREENS.md NB-02 (editor), NB-03 (kernel bar), NB-04 (data panel), NB-05 (variables); backing.ts NB-02, NB-02b, NB-03, NB-05, NB-07 (autosave)
- **Purpose:** Edit and run a notebook: code and Markdown cells with Jupyter-style keyboard modes, a kernel bound to one published version, and side panels for files, data, outline, packages and variables.

### Structure

Full-bleed: a column of height `calc(100svh - 3rem)` with fixed bars on top and a three-part body. The cells are hand-built React (a textarea over a highlighted `pre`), not an embedded Jupyter widget.

- Title bar: FileText icon, the file name as a button (opens Rename), save state ("Unsaved changes" or "Saved `{modified}`"), `BackingTag` NB-07.
- Menu bar: six dropdown menus.
  - "File": "New notebook", "Open…", separator, "Save" (Ctrl S), "Save a copy…", "Rename…", "Download", separator, "Close and stop kernel".
  - "Edit": "Cut cell" (X), "Copy cell" (C), "Paste cell below" (V), separator, "Delete cell" (D D), "Undo delete" (Z), separator, "Move cell up", "Move cell down", separator, "Clear output of cell", "Clear outputs of all cells".
  - "View": "Show/Hide data panel", "... files panel", "... outline panel", "... packages panel", "... variables panel".
  - "Run": "Run selected cell" (Ctrl Enter), "Run cell and select below" (Shift Enter), separator, "Run all cells", "Run all above", "Run selected and all below".
  - "Kernel": "Interrupt" (I I), "Restart" (0 0), "Restart and clear outputs", "Restart and run all", separator, "Start kernel" or "Stop kernel".
  - "Help": "Keyboard shortcuts".
- Toolbar (muted background), icon buttons with tooltips: "Save (Ctrl S)", "Insert cell below (B)", "Cut cell (X)", "Copy cell (C)", "Paste cell below (V)", divider, "Run cell and select below (Shift Enter)", "Interrupt the kernel (I I)", "Restart the kernel (0 0)", "Restart the kernel and run all cells", divider, cell type select ("Code" / "Markdown"). Right side: "Edit mode" or "Command mode", divider, "Python 3 (Supabricks)", and a kernel indicator dot with tooltip "Kernel `{state}`".
- Context bar (olap-tinted):
  - Kernel stopped: "No kernel is running. Starting one reads the latest version (`{n}`) of `{db}` / `{branch}` and takes one analytical slot." and a "Start kernel" button on the right.
  - Otherwise: olap dot + "Kernel reads version `{n}` of `{db}` / `{branch}`" ("Starting kernel on ..." while starting); "`{k}` newer version(s) exist. The kernel keeps the one it started with."; amber "The environment changed. Restart to use it."; right-aligned "Environment default, Python 3.12"; and an outline "Restart on latest" button when there are newer versions or a stale environment.
- Body, left to right:
  - Icon rail (2.5rem): toggles "Files", "Data", "Outline", "Packages", "Variables" (one panel open at a time; clicking the active one closes it).
  - Side panel (15rem, when open; default "data"), titled with the panel name:
    - files: every notebook as a link (current one highlighted, green dot when its kernel runs) and "All notebooks".
    - data: olap dot + pipeline name; one native `details` per synced table with a "+" button (title "Insert a cell that loads this table") and, expanded, column name + Delta type; note "Use `spark.table()` or `spark.sql()`. Tables are read only."
    - outline: level 1 to 3 headings from Markdown cells, indented by level; empty text "Headings in Markdown cells appear here."
    - packages: name and version of packages in the running environment, and "Manage environment" (link to `/notebooks/environment`).
    - variables: `BackingTag` NB-05, then a fixed list (spark, orders, customers, by_region, df with type and summary) once any cell has run and the kernel is not stopped; otherwise "Run a cell to see its variables."
  - Cell area (scrolls; content max width 1040px). Each cell: a 4px selection bar (primary when selected), a 4rem prompt gutter ("[`n`]:", "[*]:" while queued or running, "[ ]:" when never run; empty for Markdown), and the body. Code cells and Markdown cells being edited use `CodeInput` in a bordered box (primary border in edit mode); Markdown cells otherwise render through `Markdown`. Outputs follow, each via `OutputView`, with an "[`n`]:" prompt only for result outputs. The selected cell has a floating toolbar at its top right: "Move up", "Move down", "Insert cell below", "Delete cell (D D)". After the last cell: a dashed button "Click to add a cell".

### Components

| Component | Kind | Used for |
|---|---|---|
| `BackingTag` | shared (`components/common.tsx`) | NB-07 in the title bar, NB-05 in the variables panel |
| `CodeInput`, `Markdown`, `OutputView` | shared (`components/notebook-parts.tsx`) | Cell input, rendered Markdown, outputs |
| `Button`, `Dialog*`, `DropdownMenu*` (with `DropdownMenuShortcut`), `Input`, `Select*`, `Tooltip*` | ui | Menus, toolbar, dialogs |
| `Tool` | local (`Tool`) | Icon button with tooltip (toolbar and cell toolbar) |
| Menu bar built from a `[label, Item[]][]` table | inline, proposed `MenuBar` | File / Edit / View / Run / Kernel / Help |
| Kernel indicator dot | inline, proposed `KernelIndicator` | Toolbar right side |
| Context bar | inline, proposed `ContextBar` (SCREENS.md G-03) | Version, newer-version and environment notices |
| Icon rail + side panel | inline, proposed `SidePanelRail` | Files / Data / Outline / Packages / Variables |
| Cell (gutter, input, outputs, floating toolbar) | inline, proposed `NotebookCell` | Every cell |
| Table list with expandable columns | inline, proposed `TableSchemaList` | Data panel (same shape as the Versions sheet and the Spark editor's catalog list) |

### Interactions and states

- Unknown notebook name redirects to `/notebooks`.
- Modes: command mode (focus on the cell list) and edit mode (focus in a textarea). Clicking a cell selects it in command mode; focusing its input enters edit mode; double-clicking a rendered Markdown cell edits it; Esc returns to command mode.
- Command-mode keys: Enter (edit), Up / K and Down / J (select), A / B (insert above / below), M / Y (to Markdown / code, clearing outputs), X / C / V (cut / copy / paste below), Z (undo the last delete), D D (delete), I I (interrupt), 0 0 (restart), Shift Enter, Ctrl/Cmd Enter, Ctrl/Cmd S. Double keys must repeat within 600 ms.
- Edit-mode keys: Esc, Shift Enter, Ctrl/Cmd Enter, Ctrl/Cmd S, Tab (inserts four spaces).
- "Run cell and select below" on the last cell appends a new cell and enters edit mode; otherwise it selects the next cell.
- Kernel state machine (`KernelState`): `stopped` to `starting` (1300 ms) to `idle`; `idle` to `busy` while cells run, back to `idle`; "Interrupt" (only when busy) returns to `idle` and gives the running cell a `KeyboardInterrupt` error output; "Stop kernel" goes to `stopped`, clears the version and toasts "Kernel stopped"; "Restart" re-runs the start sequence and toasts "Kernel restarted on version `{n}`". Indicator dot: dashed muted ring (stopped), pulsing info fill (starting), hollow ring (idle), solid (busy). The backing note for NB-03 lists more states (interrupting, stopping, failed, lost, expired) that the prototype does not model.
- Starting a kernel: adds a session "Notebook: `<name>`" (compact) on the latest version of the pipeline, copies each package's prepared version into running, resets the execution counter. Refusals: toast "Nothing is synced yet. Create a pipeline in Sync first."; or toast "Analytical capacity is in use" with description "Close a session to start this kernel." and an action "Sessions" (goes to `/analytics/sessions`) when the other sessions already fill the two slots.
- Running cells: running with a stopped kernel starts it first. Selected code cells with non-empty source are marked queued, then each runs in order: outputs cleared, `evaluate()` returns outputs and a delay (180 to 1300 ms), the execution count increments. An error output stops the remaining cells. A token counter cancels in-flight runs on interrupt, stop or restart.
- `evaluate()` is a stand-in: seeded cells whose source is unchanged return their canned outputs; an `import` of a module that is neither standard nor in the running environment returns a `ModuleNotFoundError` traceback (the third cell of `churn-features.ipynb` imports polars); otherwise outputs are pattern-matched (`print("...")` text, `.show()` gives a fixed ASCII table, a trailing `df` / `.toPandas()` / `.head(` gives a fixed DataFrame, a trailing arithmetic expression or string literal is echoed).
- Cell operations: insert, delete (a single remaining cell is replaced by an empty one; one-level undo), move up / down, cut / copy / paste (one-cell clipboard), change type, clear outputs.
- Save is explicit: "Save" clears `dirty`, sets `modified` to "Just now", toasts "Notebook saved". Editing sets `dirty`. There is no autosave (NB-07).
- Dialogs: "Rename notebook" ("The file is renamed in the project.", button "Rename") and "Save a copy" ("The copy has no running kernel.", button "Save copy") share one dialog with a monospace name input; the confirm button requires a name matching `^[\w.-]+\.ipynb$` that is not taken. Rename also relabels the owning session and replaces the URL; save-a-copy navigates to the copy. "Keyboard shortcuts" dialog: description "The same shortcuts as Jupyter. Single-letter keys work in command mode." and a two-column list of 13 shortcuts.
- "Download": toast "Downloaded `<name>` (simulated)". "New notebook": goes to `/notebooks?new=1`. "Close and stop kernel": stops the kernel if running and returns to `/notebooks`.

### Data

- Store: `notebooks`, `setNotebooks`, `sessions`, `setSessions`, `pipelines`, `databases`, `packages`, `setPackages`.
- `Cell`: `id: string`, `type: 'code' | 'markdown'`, `source: string`, `outputs: Output[]`, `count: number | null`, `state?: 'queued' | 'running'`, `canned?: Output[]`, `seed?: string`, `ms?: number`.
- `Output` (union on `kind`): `text` (`text`, `result?`), `table` (`columns: string[]`, `rows: (string | number)[][]`, `result?`, `note?`), `chart` (`title`, `ylabel`, `data: { label, value }[]`), `error` (`ename`, `evalue`, `traceback`).
- The pipeline is always `pl_7c41e0a2` (hard-coded id, else the first pipeline). `TABLES`, `deltaType()`, `SLOTS`, `slotsOf()` from `lib/data.ts`; `evaluate()`, `newCell()` from `lib/notebooks.ts`.
- Local state: selected cell, mode, open panel, clipboard, undo slot, dialog, rename text.
- Hard-coded in JSX: "Python 3 (Supabricks)", "Environment default, Python 3.12", the variables list, the `SHORTCUTS` table, session `started: '14:05'` and `expiresMin: 15`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Jupyter editing: code and Markdown cells, run, run all, standard shortcuts | NB-02 | live | | Untagged. backing.ts describes "An embedded JupyterLab notebook widget"; the prototype is hand-built cells |
| Rich outputs beyond text, HTML and images | NB-02b | new | #276 | Untagged; the prototype renders text, a table, an SVG bar chart and errors |
| Kernel: start, stop, restart, interrupt, reconnect, restart on the latest version | NB-03 | live | | Untagged; no reconnect in the prototype |
| Variable inspector and kernel memory and CPU | NB-05 | new | #277 | Tagged in the variables panel; memory and CPU are not shown |
| Autosave and checkpoints | NB-07 | new | #278 | Tagged in the title bar next to the save state |
| Notebook files: list, new, rename, save a copy, download | NB-01 | live | | Untagged; File menu |

ID mismatches to keep in mind for this group: SCREENS.md uses NB-03 for the kernel bar, NB-04 for the data panel, NB-06 for an environments list and NB-07 for environment detail; backing.ts has no NB-04, uses NB-06 for the whole environment page and NB-07 for autosave and checkpoints.

---

**Group 4 of 4: Catalog**

## Catalog (frame)

Common to the three tab pages below.

- **Route:** `/catalog` and `/catalog/:tab` where tab is `explorer` (default), `publications`, `shared`
- **Source:** `prototype/src/pages/Catalog.tsx` (`Catalog`, default export; local `Explorer`, `Detail`, `Publications`, `SharedTab`, `PublishDialog`, `Node`, `Arrow`)
- **Screen IDs:** UC-03 (publish, SCREENS.md) / UC-03a, UC-03b; UC-06 (catalog service)

Structure (padded page):

- `PageHeader`: title "Catalog"; description "Every analytical table this project owns or has been given, in one place. Backed by open-source Unity Catalog, so other engines that speak its protocol can find the same tables."; actions: a bordered status button "Unity Catalog ready" (green dot) and a primary "Publish" button (Upload).
- Tab strip (`TabsList variant="line"`): "Tables" (Database icon, value `explorer`), "Publications" (Upload), "Shared datasets" (Share2). Changing tab navigates to `/catalog/:tab`.

Overlays owned by the frame:

- Publish dialog (two steps, max width xl), opened by the header "Publish" or the Publications tab's "Publish".
  - Step 1, title "Publish to the catalog", description "Publishing makes a version of your analytical tables discoverable by other projects. They can read it once they bind it." Fields: select "Tables from" (pipelines with a version, "`db` / `branch`, version `{n}`"); two radio cards "Version `{n}` only" ("Readers get exactly this version until you publish again.") and "Always the latest version" ("Readers see new versions as sync publishes them."). Buttons "Cancel", "Review".
  - Step 2, title "Review publication", description "Check what will be published before confirming." Bordered rows "Name" (`sales_analytics.{db}`), "Contents", "Tables", "Revision" ("1", or "`{n+1}`, replacing revision `{n}`"); bullets "All `{n}` tables are published together." (with `BackingTag` UC-03b), "No data is copied. The published version is kept until you withdraw it and its readers finish.", "Publishing does not give anyone access. Another project must bind the dataset to read it." Buttons "Back", "Publish".
  - "Publish" inserts a publication with state `publishing` at the top of the list (replacing an existing published one for the same pipeline, keeping its consumers), toast "Publication started"; after 1600 ms the state becomes `published`.
- Catalog service sheet (right, max width md), opened by "Unity Catalog ready". Title "Catalog service" with `BackingTag` UC-06; description "The Unity Catalog server this installation runs for you."; facts "Status" (`StatusBadge` running), "Kind" ("Local, bundled with Supabricks"), "Version" ("Unity Catalog (open source) 0.3"), "Address" ("127.0.0.1:8743"), "Reachable from" ("This device only"), "Objects" ("3 catalogs, 4 schemas, 6 tables"); outline buttons "Restart" (toast "Catalog service restarted (simulated)") and "Rotate access key" (toast "Access key rotated (simulated)"); a bordered note "Use an existing Unity Catalog" with the command `supabricks catalog service configure external`. Every value in the sheet is hard-coded.

Data: store `pipelines`, `databases`, `publications`, `setPublications`. An unknown tab segment renders the header and tab strip with no panel.

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Publish a reviewed version to the catalog | UC-03a | live | | Untagged; publish dialog |
| Publish a chosen subset of tables | UC-03b | new | #282 | Tagged in the review step; the prototype also publishes all tables |
| Catalog service: health, restart, rotate key, external metastore | UC-06 | api | | Tagged in the sheet title |

## Catalog: Tables

- **Route:** `/catalog`, `/catalog/explorer` (example: `/catalog/explorer`)
- **Screenshot:** ![Catalog: Tables](../screenshots/catalog-explorer.png)
- **Source:** `prototype/src/pages/Catalog.tsx` (`Catalog`; local `Explorer`, `Detail`, `Node`, `Arrow`)
- **Screen IDs:** UC-01, UC-02 (SCREENS.md table detail) / UC-02a, UC-02b, UC-07
- **Purpose:** Browse analytical tables by catalog and schema and inspect one: description, columns, sample rows, version history, lineage and who can read it.

### Structure

Inside the frame, a two-column grid (250px / rest at `lg`).

- Left: tree panel (bordered, sidebar-tinted). Search input (placeholder "Search tables"). Then one group per source: a muted label ("This project", "Shared by `{owner}`"), a catalog line (Library icon, monospace), a schema line (FolderClosed, indented), and table buttons (Table2 icon in olap colour, indented further; the selected one highlighted). With seed data: `sales_analytics` / `app` / customers, orders, order_items; and `finance` / `billing` / invoices, payments. Footer text "PostgreSQL tables are in the object explorer." (link to `/explorer`).
- Right: detail for the selected table (default `sales_analytics.app.orders`).
  - Header: full name in monospace (`h2`); meta line with olap dot "Delta table", then for own tables "Owned by this project", green "Published, revision `{n}`" or "Not published", and the pipeline's `freshness()`; for shared tables "Shared by `{owner}`", "Revision `{n}`", amber "Update available". Buttons: outline "New notebook" (BookOpen; goes to `/notebooks?new=1`) and primary "Query" (Sparkles; goes to `/analytics/sql`).
  - In-page tab strip (same line style; not in the URL): "Overview", "Columns", "Sample", "History", "Lineage", "Permissions".
    - Overview: "Description" label with `BackingTag` UC-02a and a click-to-edit text (own tables); a two-column definition list: "Rows", "Columns", "Format" ("Delta Lake on Parquet"), "Writable" ("No. Analytical tables are read only."), then for own tables "Source" (oltp dot, `public.<name>` "on app / main"), "Kept current by" (link "`{Mode}` sync" to the pipeline), "Current version", "Stored at" (a path); for shared tables "Owner project", "Published", "Bound since", "Copied here" ("No. Read in place from the owner's publication.").
    - Columns: table "Column", "Type" (olap colour), "Nullable" (Yes / No), "Description" (or muted "None").
    - Sample: line "The first `{n}` rows of version `{v}`. Reading a sample starts a short session." (or "of revision `{r}`") and a `DataGrid` (max height 420px).
    - History: table "Version" (own) or "Revision" (shared), "Published", "Change"; own tables list eight versions ("`{by}`, `{n}` rows changed") and a link "All versions" to `/analytics/versions`; shared tables list five revisions with a "bound" chip on the bound one.
    - Lineage: a horizontal chain of node cards joined by chevrons, in a muted bordered panel. Own table: "PostgreSQL table" (oltp accent, links to `/tables`) - "Sync pipeline" (mode and freshness, links to the pipeline) - "This table" (olap accent, "version `{n}`") - a stacked column of readers: "Publication" (links to `/catalog/publications`), one "Notebook" per running kernel (links to the notebook), "Spark SQL" / "SQL editor tab" when a SQL session exists; or "Nothing reads this table yet." Shared table: "Project" - "Publication" - "This table" ("bound, read in place") - "Nothing in this project reads it yet." Footnote "Lineage is recorded from sync, publication and open sessions. It is not traced through Python code or individual columns." with `BackingTag` UC-02b.
    - Permissions: table "Who", "Can", "Through" with "Local owner / Read, publish, withdraw / Owner of this installation" and, for a published own table, one row per consumer project. Footnote "This installation has one owner, so there is nobody else to grant access to. On a shared server, read access is granted per person or group and enforced by Unity Catalog." followed by a `BackingTag` UC-07 that never renders because UC-07 is `live`.

### Components

| Component | Kind | Used for |
|---|---|---|
| `BackingTag` | shared (`components/common.tsx`) | UC-02a, UC-02b, UC-07 |
| `DataGrid` | shared (`components/data-grid.tsx`) | Sample rows (read-only; double-click a cell copies it) |
| `freshness` | shared (exported from `pages/Sync.tsx`) | Header meta and lineage node |
| `Button`, `Input`, `Tabs*`, `Table*`, `Textarea` | ui | Controls |
| `Explorer` | local (`Explorer`) | Tree + detail layout |
| `Detail` | local (`Detail`) | Table detail with in-page tabs |
| `Node`, `Arrow` | local (`Node`, `Arrow`) | Lineage diagram |
| Catalog / schema / table tree | inline, proposed `CatalogTree` | Left panel (`components/object-tree.tsx` is not used here) |
| Click-to-edit text | inline, proposed `InlineEditText` | Description |
| Two-column definition list | inline, proposed `KeyValueList` (two-column variant) | Overview facts |

### Interactions and states

- Tree search: substring match on `catalog.schema.name`; groups with no match are hidden. There is no owner or kind filter (SCREENS.md UC-01 lists one). Only bound datasets appear.
- Selecting a table resets the in-page tabs to Overview (the `Tabs` are keyed by table name).
- Description edit (own tables only): clicking the text shows a two-row textarea with "Save" (toast "Description saved") and "Cancel". The text is local component state and is not reset when another table is selected, so the previous table's description carries over (a prototype bug). Shared tables show "No description." and are not editable.
- "Published" state and the lineage and permissions rows use the first publication with state `published`, whatever pipeline it belongs to; the pipeline shown is always `pl_7c41e0a2`.

### Data

- Store: `shared` (in `Explorer`); `pipelines`, `publications`, `shared`, `notebooks`, `sessions` (in `Detail`).
- `OWN_TABLES` and `SharedDataset.tables` are `CatTable`: `catalog`, `schema`, `name: string`, `kind: 'own' | 'shared'`, `columns: { name, type, nullable, comment? }[]`, `rows: number`, `comment?`, `source?`.
- `sampleFor(t)` (12 generated rows for own tables, 8 for shared), `versionsFor(pl, 8)`, `fmtN`, `MODE_LABEL`.
- Hard-coded in JSX: "on app / main" and "app / main" in Source and lineage, the "Stored at" path `~/.supabricks/analytics/incremental/…/{name}`, the shared history rows ("Oct `{9-i}`, 02:00", "Schema change: column added", "Nightly refresh"), the "Local owner" permission row, the catalog name `sales_analytics` and schema `app` for the own group.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Browse tables with columns, ownership and freshness | UC-01 | live | | Untagged; tree, header, Columns tab |
| Table and column descriptions | UC-02a | new | #280 | Tagged on "Description" |
| Lineage across notebooks and columns | UC-02b | new | #281 | Tagged under the lineage diagram |
| Table permissions by person or group | UC-07 | live | | Tag present in code but hidden (status live) |

backing.ts UC-08 (usage: who queried a table and how often, new, #283) has no UI on this page. Sample rows are marked "New" in SCREENS.md UC-02 but have no backing.ts entry or tag.

## Catalog: Publications

- **Route:** `/catalog/publications` (example: `/catalog/publications`)
- **Screenshot:** ![Catalog: Publications](../screenshots/catalog-publications.png)
- **Source:** `prototype/src/pages/Catalog.tsx` (`Catalog`; local `Publications`, `PublishDialog`)
- **Screen IDs:** UC-04; UC-03 / UC-03a (publish entry point)
- **Purpose:** See what this project has published to the catalog, who reads it, and withdraw a publication.

### Structure

Inside the frame:

- `Section` "Published by this project" (flush); description "Each publication is a complete set of tables at one version. Other projects find it in their catalog and bind it to read it."; header action "Publish" (small, Upload).
- Table columns: "Publication" (name in monospace, "Published `{when}`" below; the date is lowercased, so the seed row reads "Published oct 8, 16:20"), "Source" (`Route` without a version, or "Deleted pipeline"), "Revision", "Contents" ("Version `{n}`" plus "`{k}` newer versions not published" when behind, or "Always the latest"), "Status" (`StatusBadge`: published shown as "active", publishing as "starting", otherwise "idle"), "Read by" ("Project `{name}`" list or muted "Nobody yet"), and a ghost "Withdraw" button.

Seed row: `sales_analytics.app`, app / main, revision 3, "Version 4,169" with "13 newer versions not published", Active, "Project finance-ops".

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section`, `StatusBadge`, `ConfirmDelete` | shared (`components/common.tsx`) | Card, status, withdraw confirmation |
| `Route` | shared (`components/sync-parts.tsx`) | "Source" column |
| `Button`, `Table*` | ui | Table and actions |
| `Publications` | local (`Publications`) | Tab body |
| `PublishDialog` | local (`PublishDialog`) | Two-step publish (see frame) |
| In-card empty message | inline, proposed `SectionEmpty` | "Nothing is published..." |

### Interactions and states

- Empty state: "Nothing is published. Publish a version to share it with other projects."
- "Withdraw" (disabled unless state is `published`) opens `ConfirmDelete` with kind "publication" (title "Delete publication ...", button "Delete publication"; the generic dialog wording, not "Withdraw"). Consequence: with readers, "`{Projects}` reads this publication. Its open sessions finish on the version they hold, then lose access. The data stays in your project."; without, "The publication is removed from the catalog. The data stays in your project." Confirm removes the row and toasts "Publication withdrawn".
- A new publication appears with status "starting" for 1600 ms, then "active".
- The `withdrawn` state exists in the type but is never set; there is no resume action (backing.ts UC-04 mentions resume).

### Data

- Store: `publications`, `setPublications`, `pipelines`, `databases`.
- `Publication`: `id: string`, `name: string`, `pipeline: string`, `revision: number`, `version: number`, `follows: 'latest' | 'fixed'`, `state: 'published' | 'withdrawn' | 'publishing'`, `published: string`, `consumers: string[]`.
- Seed: `pub_3f9a12c0`, `sales_analytics.app`, pipeline `pl_7c41e0a2`, revision 3, version 4169, fixed, published "Oct 8, 16:20", consumers `['finance-ops']`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Publications: list, withdraw, resume, see who holds them | UC-04 | live | | Untagged; no resume in the prototype |
| Publish a reviewed version to the catalog | UC-03a | live | | Untagged; "Publish" opens the frame dialog |

## Catalog: Shared datasets

- **Route:** `/catalog/shared` (example: `/catalog/shared`)
- **Screenshot:** ![Catalog: Shared datasets](../screenshots/catalog-shared.png)
- **Source:** `prototype/src/pages/Catalog.tsx` (`Catalog`; local `SharedTab`)
- **Screen IDs:** UC-05
- **Purpose:** Bind datasets published by other projects, review and accept their new revisions, and remove a binding.

### Structure

Inside the frame, two `Section` cards stacked:

- "Bound to this project" (flush); description "Datasets other projects published that this project has chosen to use. They appear in the catalog and can be queried from Spark and notebooks." Table columns: "Dataset" (name in monospace, comment below), "Shared by" ("Project `{owner}`"), "Tables" (monospace comma list), "Revision" (number, plus amber "Revision `{n}` is available"), actions (outline "Review update" when a newer revision exists, ghost "Remove").
- "Available to bind" (flush); description "Published by other projects on this installation. Seeing a dataset here does not give you its data; binding it does." Table columns: "Dataset", "Shared by", "Tables", "Published" ("`{when}`, revision `{n}`"), and a primary "Bind" button (Share2).

Seed rows: bound `finance.billing` (finance-ops; invoices, payments; revision 12 with "Revision 13 is available"); available `growth.marketing` (growth; campaigns, spend_daily; "Oct 9, 06:30, revision 5") and `finance.reference` (finance-ops; fx_rates; "Today 00:05, revision 40").

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section`, `ConfirmDelete` | shared (`components/common.tsx`) | Cards, remove-binding confirmation |
| `Button`, `Table*`, `Dialog*`, `Input`, `Label` | ui | Tables, bind and update dialogs |
| `SharedTab` (with inner `Tables`) | local (`SharedTab`) | Tab body; table-name list |
| Review dialog with consequence bullets | inline, proposed `ReviewDialog` | Bind and update dialogs |
| Change list (+ / ~ rows) | inline, proposed `ChangeList` | Revision diff in the update dialog |
| In-card empty message | inline, proposed `SectionEmpty` | Both sections |

### Interactions and states

- Empty states: "No shared datasets are bound to this project." and "Every available dataset is already bound."
- "Bind" dialog: title "Bind `{name}`"; description "Review what binding does before applying."; input "Name in this project" (monospace, prefilled with the dataset name, must match `^[a-z_][a-z0-9_.]*$`); bullets (adds `{n}` read-only table(s) to this project's catalog; "Binds revision `{n}`. You review each later revision before moving to it."; "No data is copied. Project `{owner}` can see that this project reads the dataset."; "The binding is recorded in the project, so it travels when the project is packaged."); buttons "Cancel", "Apply binding". Applying sets `bound` to "Just now" and toasts "`{name}` is bound. Find it in the catalog." The typed name is only used in the toast; it is not stored.
- "Review update" dialog: title "Update `{name}` to revision `{latest}`?"; description "What changed since revision `{n}`."; a fixed three-row change list ("+ payments.reference / string, nullable", "~ invoices / +214 rows", "~ payments / +388 rows"); "Open sessions and notebooks keep revision `{n}` until they restart. No columns were removed, so existing queries keep working."; buttons "Keep revision `{n}`" and "Update" (sets `revision` to `latest`, toast "Now on revision `{latest}`").
- "Remove": `ConfirmDelete` kind "binding" with consequence "The dataset's tables leave this project's catalog. Queries and notebooks that use them will fail. The owner's data is not affected, and you can bind it again."; sets `bound` to null, toast "Binding removed".
- Binding or removing changes the groups shown in the Tables tab tree.

### Data

- Store: `shared`, `setShared`.
- `SharedDataset`: `id: string`, `name: string`, `owner: string`, `revision: number`, `latest: number`, `published: string`, `tables: CatTable[]`, `bound: string | null` (a date label, or null when not bound), `comment: string`.
- Hard-coded: the whole change list in the update dialog (it describes finance.billing whatever dataset is open).

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Shared datasets: discover, bind, review updates and removal | UC-05 | live | | Untagged |

---

## Shared building blocks in this chapter

### `prototype/src/components/sync-parts.tsx`

| Export | Signature as written | What it renders | Used by |
|---|---|---|---|
| `SyncConfig` (type) | `Pick<Pipeline, 'mode' \| 'everySeconds' \| 'freshnessMs' \| 'batchMs' \| 'storage'>` | The editable subset of a pipeline | `SyncCreate.tsx`, `SyncDetail.tsx` (`Settings`) |
| `BUDGET` | `512 * 1024 * 1024` | Default byte budget for `Budget` | `Budget` only |
| `MODES` | `{ id: SyncMode; icon; title: string; line: string; rows: [string, string][] }[]` | Copy for the three modes: Snapshot (Camera), Triggered (Zap), Continuous (Radio); each has a one-line summary and four rows "Freshness", "Each run", "Between runs", "Best for" | `ModeCards`; `SyncCreate.tsx` (mode title in steps 4 and 5) |
| `ModeCards` | `({ value, onChange }: { value: SyncMode; onChange: (m: SyncMode) => void })` | A `RadioGroup` of three cards (three columns at `lg`): radio, icon, title, summary line, then the four label / value rows. The selected card has a primary border and tinted background | `SyncCreate.tsx` step 3; `SyncDetail.tsx` Settings "Mode" |
| `ModeSettings` | `({ cfg, set }: { cfg: SyncConfig; set: (p: Partial<SyncConfig>) => void })` | Two-column form. Non-continuous: "Schedule" select (hint "Times are UTC. If runs are missed while the database is down, one catch-up run replaces them."). Continuous: "Freshness target, seconds" (1 to 300; hint "How far behind PostgreSQL the published data may be. A target, not a guarantee. 1 to 300.") and "Minimum time between batches, seconds" (0.2 to 60, step 0.1; hint "Smaller batches publish sooner and create more files. 0.2 to 60."; error "Must not exceed the freshness target."). Always: "Storage profile" select with `BackingTag` SY-02d (hint "Compact suits data up to about 1 GiB per version. Large allows up to 128 GiB.") | `SyncCreate.tsx` step 4; `SyncDetail.tsx` Settings "Settings" |
| `Budget` | `({ label, used, total = BUDGET }: { label: string; used: number; total?: number })` | A figure in the same visual frame as `Stat` (left hairline): label, `fmtBytes(used)`, a 6px bar (olap; red at or above 80%) with a tick at 80% (title "Pressure begins at 80%"), and "of `{total}`" or "`{pct}`% of `{total}`: under pressure" | `SyncDetail.tsx` Overview |
| `Route` | `({ db, branch, version }: { db: string; branch: string; version?: number })` | Inline label: oltp dot, "`db` / `branch`" (branch monospace), arrow SVG (aria-label "syncs to"), olap dot, "Delta" or "Delta v`{version}`" | `Sync.tsx`, `SyncCreate.tsx` (review), `Analytics.tsx` (Versions context line, Sessions "Reading"), `Catalog.tsx` (Publications "Source") |

Not exported: `Field` (`{ label, hint?, children, tag? }`, a label + control + hint stack used by `ModeSettings`) and `SCHEDULES` (the six schedule options). `Field` is a general form-field wrapper and a candidate for `common.tsx`.

The helper `freshness(p: Pipeline): string` belongs with these parts but lives in `pages/Sync.tsx` and is imported from there by `SyncDetail.tsx`, `Catalog.tsx` and `Home.tsx`.

### `prototype/src/components/notebook-parts.tsx`

| Export | Signature as written | What it renders | Used by |
|---|---|---|---|
| `highlightPy` | `(src: string): ReactNode[]` | Regex tokeniser for Python: comments (muted italic), strings (`text-chart-5`), numbers (`text-chart-2`), keywords (`text-chart-1`, medium), a short list of builtins (`text-chart-4`) | `CodeInput` only |
| `CodeInput` | `forwardRef<HTMLTextAreaElement, { value: string; onChange: (v: string) => void; onKeyDown: (e: KeyboardEvent<HTMLTextAreaElement>) => void; onFocus: () => void; plain?: boolean; label: string }>` | Auto-growing code input: a highlighted `pre` sets the height and a transparent-text textarea sits on top (13px monospace, wraps). `plain` skips highlighting (Markdown source). `label` is the aria-label | `NotebookEditor.tsx` (every code cell, and Markdown cells in edit mode) |
| `Markdown` | `({ source }: { source: string })` | Minimal Markdown: `#` to `###` headings (rendered as `div role="heading"`), `-` / `*` lists, paragraphs, `**bold**`, inline code. Empty source shows "Empty Markdown cell. Double-click to edit." | `NotebookEditor.tsx` |
| `OutputView` | `({ o, count }: { o: Output; count: number \| null })` | One cell output by `kind`: `text` (monospace `pre`), `table` (pandas-style table: bold header and index column, zebra rows, right-aligned, two decimals for non-integers, optional note such as "4 rows × 4 columns"), `chart` (a fixed 460 x 280 SVG bar chart on white, x label "region"), `error` (red-tinted traceback; `{n}` in the traceback is replaced by the execution count) | `NotebookEditor.tsx` |

Not exported: `Chart` (the SVG bar chart), `inline` (bold / code spans), and the `KW` / `BI` word sets. `components/sql.tsx` has a parallel `highlight` + `SqlInput` built the same way (highlighted layer under a transparent textarea), with a line-number gutter that `CodeInput` lacks.

## Reuse notes for this chapter

| Pattern | Proposed component | Where it occurs (file:line) | Props it would need |
|---|---|---|---|
| Numbered stepper with back-navigation, a step body, and a Cancel/Back + Continue/Submit footer | `WizardFrame` (with `Stepper`) | `SyncCreate.tsx:59-69` and `:180-183`; identical stepper markup in `Import.tsx:143-151`; two-step dialog variant in `Catalog.tsx:210-256` (`PublishDialog`) | `steps: string[]`, `current: number`, `onStepChange(i)`, `canContinue: boolean`, `onCancel`, `onSubmit`, `submitLabel: string`, `locked?: boolean`, `children` |
| Left-to-right node and edge diagram coloured by engine | `FlowDiagram`, `FlowNode`, `FlowEdge` | `SyncDetail.tsx:23-68` (`Flow` with inner `Node`, `Link`); `Catalog.tsx:26-38` (`Node`, `Arrow`) and `:130-147` (lineage); `Home.tsx:22-56` (`MapRow`, same accent cards and gradient edge) | Node: `tone: 'oltp' \| 'olap' \| 'plain'`, `icon?`, `kind: string`, `title: ReactNode`, `sub?: string`, `to?: string`. Edge: `label?: string`, `sub?: string`, `dim?: boolean`, `variant: 'gradient' \| 'chevron'`. Diagram: `children`, support for a stacked column of nodes |
| Freshness text and its blocked / paused overrides | `Freshness` (plus moving `freshness()` to `lib/`) | `Sync.tsx:15-19` (helper) and `:55` (blocked override); `SyncDetail.tsx:47-51` (headline variant) and `:97`; `Catalog.tsx:59`, `:133`; `Home.tsx:39` | `pipeline` (or `mode`, `state`, `lagMs`, `lastSuccess`, `freshnessMs`), `variant: 'text' \| 'headline'`, `showTarget?: boolean` |
| Engine dot and version reference (olap square + "Version n" / "version n of db / branch", optional "latest" chip and pin) | `EngineDot`, `VersionRef` | `Sync.tsx:80-82`; `SyncDetail.tsx:64`, `:119`; `Analytics.tsx:71-74`, `:102`; `Notebooks.tsx:57`; `NotebookEditor.tsx:251`, `:271`; `Catalog.tsx:57`, `:88`; `sync-parts.tsx:110-114` | `engine: 'oltp' \| 'olap'`; `n: number`, `source?: string`, `latest?: boolean`, `pinned?: boolean`, `onClick?` |
| Capacity shown as discrete slots, and usage against a byte budget | `SlotMeter`; generalise `Budget` to `CapacityMeter` | Slots: `Analytics.tsx:175-181`; capacity checks repeated in `Analytics.tsx:224-228`, `NotebookEditor.tsx:65-71`, `SqlEditor.tsx:124`, `SqlEditor.tsx:268`, `Home.tsx:113`. Bytes: `sync-parts.tsx:90-104` | `SlotMeter`: `used`, `total`, `label`, `hint?`. `CapacityMeter`: `label`, `used`, `total`, `format(n)`, `pressureAt = 0.8`. A `useSlots()` hook for `used` / `free` / `canOpen(profile)` |
| Detail page whose tabs are URL segments | `RouteTabs` | `SyncDetail.tsx:251-259`; `Catalog.tsx:392-401`; same `TabsList` classes at `DatabaseDetail.tsx:325`, `Jobs.tsx:453`, `Project.tsx:368`; in-page twin at `Catalog.tsx:68-71` | `tabs: { value: string; label: string; icon?: ReactNode }[]`, `basePath: string`, `value: string`, `fallback?: string` (none of the current pages handles an unknown segment), `children` |
| Resource header: title with monospace part, status badge, inline meta list, action cluster with a More menu | `ResourceHeader` | `SyncDetail.tsx:214-241` (does not use `PageHeader`); `Catalog.tsx:53-67` (table detail header) | `title: ReactNode`, `status?: string`, `meta: [string, ReactNode][]`, `actions: ReactNode`, `level?: 1 \| 2` |
| Filter input with inset search icon, a count and an optional tag | `ListToolbar` / `SearchInput` | `Sync.tsx:37-41`; `Notebooks.tsx:44-48`; `Catalog.tsx:177` (compact); also `Branches.tsx:222`, `Databases.tsx:143`, `Home.tsx:186`, `Jobs.tsx:212` | `value`, `onChange`, `placeholder`, `count?: string`, `size?: 'sm' \| 'md'`, `children` (tags, extra filters) |
| Bordered table card with tinted header and first-column padding, outside a `Section` | `TableCard` | `Sync.tsx:42`; `Analytics.tsx:55`; `Notebooks.tsx:49`; `Catalog.tsx:102`, `:116`, `:152`; `Project.tsx:96` | `children`, `tintHeader?: boolean`; or fold into `Section` with an untitled mode |
| Per-row "..." actions menu | `RowActions` | `Sync.tsx:59-70`; `Notebooks.tsx:61-71`; also `Branches.tsx:189`, `Databases.tsx:181`, `Jobs.tsx:233` | `label: string` (aria), `items: ({ label, icon?, onSelect, disabled?, destructive? } \| 'separator')[]` |
| Centred muted sentence as the empty state inside a flush `Section` | `SectionEmpty` (or a variant of `Empty`, which none of these pages use) | `Analytics.tsx:207`; `Catalog.tsx:288`, `:323`, `:341`; `Notebooks.tsx:163` | `children`, `compact?: boolean` |
| Tinted banner with icon, title, text and an optional action | `Callout` | `SyncDetail.tsx:243-249` (destructive, with button); `SyncCreate.tsx:111-116` (warning); `SyncDetail.tsx:90-93` (neutral); also `Home.tsx:90`, `Import.tsx:234`, `Secrets.tsx:60`, `Project.tsx:363` | `tone: 'neutral' \| 'info' \| 'warning' \| 'danger'`, `icon?`, `title?`, `children`, `action?: ReactNode`, `to?: string` |
| Label / value lists in four layouts | `KeyValueList` | Bordered rows: `SyncCreate.tsx:155-161`, `Catalog.tsx:235-240`. Grid: `Analytics.tsx:106-112`, `Catalog.tsx:407-414` (also `Branches.tsx:306`, `Project.tsx:134`, `Admin.tsx:100`). Two-column: `Catalog.tsx:82-98`. Inline: `SyncDetail.tsx:220-224` | `items: [string, ReactNode][]`, `variant: 'rows' \| 'grid' \| 'two-column' \| 'inline'`, `labelWidth?` |
| Review-before-apply dialog: title, description, consequence bullets, optional field, confirm | `ReviewDialog` | `SyncDetail.tsx:261-278` (resync); `Catalog.tsx:344-358` (bind), `:359-370` (update); `Analytics.tsx:134-153` (clean up); acknowledgement card `SyncCreate.tsx:162-175` | `open`, `onOpenChange`, `title`, `description`, `points: ReactNode[]`, `children?` (fields), `confirmLabel`, `cancelLabel = 'Cancel'`, `confirmDisabled?`, `onConfirm` |
| Danger zone rows (title, sentence, button) | `DangerZone`, `DangerRow` | `SyncDetail.tsx:176-189`; `DatabaseAdmin.tsx:142` | `title`, `description`, `actionLabel`, `onAction`, `variant: 'outline' \| 'destructive'` |
| Analytical table list that expands to columns and Delta types | `TableSchemaList` (and `TypeMappingTable`, `ColumnTypeChip`) | Native `details`: `Analytics.tsx:116-124`, `NotebookEditor.tsx:272-279`, `SqlEditor.tsx:166`. Accordion with PostgreSQL to Delta mapping: `SyncDetail.tsx:133-158`. Chips: `SyncCreate.tsx:126-133`. Catalog tree: `Catalog.tsx:178-193` | `tables: { key: string; rows?: number; columns: { name; pgType?; deltaType: string \| null }[] }[]`, `mode: 'delta' \| 'mapping'`, `action?(key): ReactNode`, `selected?`, `onSelect?`. SCREENS.md expects one object tree for the catalog and the notebook data panel; `object-tree.tsx` is not used by either |
| Radio option as a bordered card with title and description | `RadioCard` | `sync-parts.tsx:26-40` (`ModeCards`); `Catalog.tsx:225-231` (publish "follows") | `value`, `title`, `description?`, `icon?`, `children?` (detail rows) |
| Pipeline select showing "db / branch" | `PipelineSelect` | `Analytics.tsx:18-26` (local `PipelinePicker`); `Catalog.tsx:220-223` (inline, with version and a `version > 0` filter) | `value`, `onChange`, `showVersion?: boolean`, `filter?(p): boolean`, `className?` |
| Timestamped log list; change list with + / ~ markers | `EventList`; `ChangeList` | `Notebooks.tsx:165-167` (History); `Catalog.tsx:362-366` (revision diff) | `EventList`: `items: { time: string; title: string; detail?: string }[]`. `ChangeList`: `items: { op: 'add' \| 'change' \| 'remove'; name: string; detail?: string }[]` |
| Context bar stating engine, source, version held and newer-version / stale-environment prompts | `ContextBar` (SCREENS.md G-03) with `NewerVersionsNote` | `NotebookEditor.tsx:246-258`; the "newer versions" sentence also at `Analytics.tsx:194` and `Catalog.tsx:279` | `source: string`, `version: number \| null`, `latest: number`, `status`, `environment?: string`, `stale?: boolean`, `onRestart?`, `onStart?` |
| Icon button with tooltip | `IconButton` | `NotebookEditor.tsx:30-34` (`Tool`), used at `:219-228`, `:326-329`; rail buttons `:263` repeat the same structure | `label: string`, `onClick`, `disabled?`, `pressed?`, `tooltipSide?`, `children` (icon) |
| Menu bar generated from a data table of items | `MenuBar` | `NotebookEditor.tsx:170-194` (definition), `:208-217` (render) | `menus: [label: string, items: ({ label; kbd?; onSelect; disabled? } \| 'sep')[]][]`, `onCloseAutoFocus?` |
| Simulated long-running operation: optimistic state, loading toast keyed by resource id, timer, success toast | `useOperation` hook (maps to SCREENS.md G-04 operation toasts) | `SyncCreate.tsx:43-52`; `SyncDetail.tsx:205-210`; `Sync.tsx:63`; `Notebooks.tsx:99-106`; `Catalog.tsx:251-254`; `Analytics.tsx:229-232`; `NotebookEditor.tsx:69-80` | `start({ id, pending: string, done: string, run: () => Promise<void>, onStart, onDone })`; returns `busy` |
| Hard-coded "the" pipeline lookup by id `pl_7c41e0a2` | `useDefaultPipeline()` or an explicit pipeline reference on notebooks and catalog tables | `Notebooks.tsx:31`; `NotebookEditor.tsx:55`; `Catalog.tsx:45` | Returns `{ pipeline, label }`; in the real product a notebook, session and catalog table each need to carry their own source pipeline |
| Label + control + hint (+ tag) form field | `Field` (promote from `sync-parts.tsx`) | `sync-parts.tsx:46-54`; hand-rolled `grid gap-1.5` label stacks at `SyncCreate.tsx:75-88`, `Analytics.tsx:140-146`, `:216-223`, `Catalog.tsx:218-224`, `:348`, `Notebooks.tsx:126` | `label`, `hint?`, `error?`, `tag?`, `htmlFor?`, `children` |
