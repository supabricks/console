# Jobs, alerts, access and administration

This chapter covers the project sections Jobs (`/jobs/*`), Alerts (`/alerts/*`) and Access (`/access/*`, including Secrets), plus the installation-level Administration pages (`/admin/people`, `/admin/groups`, `/admin/services`, `/admin/signin`, `/admin/audit`). According to `prototype/src/lib/backing.ts`, **Jobs (JB-01 to JB-07), Alerts (AL-01 to AL-05) and Secrets (SC-01 to SC-04) are entirely new backend work** (every ID is `new`; platform issues #297, #298, #299). **Access and Administration (AC-02 to AC-11) belong to the governed server profile**: most are `api` (the server has the admin command, the console has no UI), AC-06 project roles is `live`, and the "b" variants plus AC-11 are `new`.

Conventions used below:

- Every page in this chapter is **padded**: the shell renders it inside `main.mx-auto.w-full.max-w-[1240px].px-8.py-7` (`App.tsx:368`). None is full-bleed.
- `<BackingTag id>` only renders when the prototype's "Show backend tags" toggle is on and the ID is not `live`. It shows "Needs backend" (`new`) or "API only" (`api`); the `compact` form shows `!` or `i`.
- The prototype's fixed "now" is Oct 10 2026, 14:05 UTC and the signed-in user is Maya Okafor (`ME = 'pr_maya'`). Both are hard-coded in many handlers.
- `/access` redirects to `/access/roles`; `/admin` redirects to `/admin/people`. On `/admin/*` the sidebar swaps to "Projects" plus an "Administration" list, the breadcrumb reads "Administration > <label>", and the `AlertBell` is hidden.
- Sidebar entries (`App.tsx` `SECTIONS`): Jobs = "All jobs", "Runs", "New job"; Alerts = "Alerts", "Rules", "Destinations"; Access = "Roles", "Data permissions", "Run permissions", "Catalog grants", "Secrets", "Access log". `ADMIN` = "People", "Groups", "Service accounts", "Sign-in", "Usage", "Audit log", "Server" (Usage and Server are documented in other chapters).

## Jobs list

- **Route:** `/jobs` (example: `/jobs`)
- **Screenshot:** ![Jobs list](../screenshots/jobs.png)
- **Source:** `prototype/src/pages/Jobs.tsx` (`Jobs`, default export)
- **Screen IDs:** JB-01, JB-04
- **Purpose:** See every unattended job in the project with its trigger, recent run health and next start, and run, pause, open or delete one.

### Structure

- Padded page.
- `PageHeader`: title "Jobs", tag `BackingTag JB-01`, description "Run a notebook or a saved query without anyone at the keyboard: on a schedule, or each time fresh data arrives from PostgreSQL.", action button "New job" (Plus icon, goes to `/jobs/new`).
- Stat strip, `grid-cols-2` / `lg:grid-cols-4`, four `Stat` tiles:
  - "Active jobs": count of `state === 'active'`; sub "`N` paused".
  - "Runs today": runs whose `started` begins with "Oct 10"; sub "`N` succeeded".
  - "Needs attention": jobs whose newest run is `failed`; sub lists their names or "Every job’s last run succeeded".
  - "Next run": value "15:05", sub "revenue-by-region-hourly" (both hard-coded).
- Filter row: search `Input` with a Search icon, placeholder "Filter jobs" (`w-64`), then a muted count "`N` jobs".
- Bordered table, row height 56 px, whole row clickable (goes to `/jobs/<id>`). Columns:
  - "Job": mono job name (muted when paused) over a `TaskLabel` (notebook or query icon, task ref, and ", <engine>" for queries).
  - "When": `describeTrigger(job.trigger)` text, for example "Every day at 02:30 UTC".
  - "Recent runs": `Dots` (up to 12 status bars, oldest left) or "No runs yet".
  - "Last run": `StatusBadge` over the start time, or "Never".
  - "Next run": "Paused" when paused, otherwise `job.nextRun` (blank for manual jobs).
  - "Runs as": `Who` (service account, no sub-line).
  - Unlabelled actions column (`w-36`): ghost button "Run now" (Play icon) and a kebab `DropdownMenu` with "Pause" or "Resume", "Settings", separator, "Delete" (destructive).
- Footnote: "Jobs that read analytical tables use the same two session slots as people. A job that cannot get a slot within its start window is skipped and shown here, never run late without telling you."

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Stat`, `StatusBadge`, `BackingTag`, `ConfirmDelete` | shared (`components/common.tsx`) | Header, stat strip, last-run status, backend tag, typed-name delete |
| `Who` | shared (`components/access-parts.tsx`) | "Runs as" cell |
| Button, Input, Table, DropdownMenu, Tooltip | ui | Controls, table, row menu, dot tooltips |
| `Dots` | local (`Dots`) | Last 12 runs as coloured bars with tooltip "<state>, <started>"; skipped runs are short bars |
| `TaskLabel` | local (`TaskLabel`) | Icon plus task reference under the job name |
| `useRuns` | local hook (`useRuns`) | `start(job)` and `stop(run)` with simulated progress |
| `usePipelineName` | local hook (`usePipelineName`) | Turns a pipeline id into "<database> / <branch>" for trigger text |
| Table box and header classes (`BOX`, `HEAD` constants) | inline (proposed `DataTable`) | Bordered list table with muted header |
| Search input with count | inline (proposed `FilterBar`) | "Filter jobs" row |
| Primary button plus kebab menu | inline (proposed `RowActions`) | Last column |

### Interactions and states

- Search filters on `name + task.ref`, case-insensitive. There is no empty-state row when nothing matches (the table body is simply empty).
- "Run now": prepends a `queued` run, toast "<job> started" with description "It runs with the job’s identity, not yours."; a 900 ms timer flips it to `running`, a 4200 ms timer to `succeeded` (18 s for a query, 284 s for a notebook). All simulated in the store.
- "Pause" / "Resume" in the row menu toggles `state` and clears or recomputes `nextRun`. No toast here (the detail page does toast). Resuming here stores the first `nextRuns()` string with its weekday prefix (for example "Mon Oct 12, 06:00"), while the detail page strips the prefix; both fall back to "After the next sync" even for manual jobs.
- "Settings" goes to `/jobs/<id>/settings`.
- "Delete" opens `ConfirmDelete` (kind "job", consequence "The job stops running. Its run history and saved outputs are removed with it."); confirming removes the job from the store. Its runs are not removed from `jobRuns`.
- Paused jobs render the name muted and "Paused" in the "Next run" column.

### Data

- `useStore()`: `jobs: Job[]`, `setJobs`, `jobRuns: JobRun[]`, `setJobRuns`, `pipelines`, `databases` (for pipeline names).
- `Job`: `{ id, name, description, task: { kind: 'notebook'|'query', ref, engine?: 'PostgreSQL'|'Spark', follow: 'pinned'|'latest', revision }, trigger, params: [string, string][], timeoutMin, retries, retryWaitMin, overlap: 'skip'|'queue', runAs (principal id), notify: string[] (principal or group ids), state: 'active'|'paused', created, nextRun: string|null }`.
- `JobTrigger`: `{ kind: 'schedule', every: 'minutes'|'hourly'|'daily'|'weekly'|'cron', minutes?, at?, days?, cron? }`, `{ kind: 'pipeline', pipeline }` or `{ kind: 'manual' }`.
- `JobRun`: `{ id, job, n, trigger: 'Schedule'|'Manual'|'After sync'|'Retry', state: 'succeeded'|'failed'|'running'|'queued'|'cancelled'|'skipped', started, seconds, attempt, version: number|null, by, error?, rows? }`.
- Seed data (`lib/jobs.ts`): four jobs `job_nightly`, `job_churn`, `job_region`, `job_tables` (paused); 17 runs.
- Hard-coded in JSX: the "Next run" stat, the "Oct 10" day prefix, and in `useRuns` the start time "Oct 10, 14:05", starter "Maya Okafor" and data version `4169`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Jobs: run a notebook or saved query unattended, at a pinned or latest revision | JB-01 | new | #297 | Tagged on the page header |
| Run now, pause, resume, stop, retry | JB-04 | new | #297 | Untagged; "Run now", "Pause", "Resume" live here |
| Triggers: schedule, after a sync publishes, or by hand | JB-02 | new | #297 | Untagged here; the "When" and "Next run" columns depend on it |

## All runs

- **Route:** `/jobs/runs` (example: `/jobs/runs`)
- **Screenshot:** ![All runs](../screenshots/jobs-runs.png)
- **Source:** `prototype/src/pages/Jobs.tsx` (`AllRuns`)
- **Screen IDs:** JB-03, JB-04
- **Purpose:** Browse every run of every job, newest first, and open one for its steps, output, log and the data version it read.

### Structure

- Padded page.
- `PageHeader`: title "Runs", tag `BackingTag JB-03`, description "Every run of every job in this project, newest first. Open one for its output, its log and exactly which data it read." No actions.
- Filter row: `Select` "Job" (`w-64`; "All jobs" plus each job name in mono), `Select` "Status" (`w-40`; "Any status", then succeeded, failed, running, queued, cancelled, skipped, capitalised), count "`N` runs".
- `RunsTable` with `showJob`. Columns: "Run" (number, plus "try N" when `attempt > 1`), "Job" (mono name), "Status" (`StatusBadge`), "Started (UTC)", "Took" (right-aligned; "Running" while running), "Started by" ("Schedule", "Retry", or the person), "Data version" (right-aligned), "Detail" (error text, destructive colour when failed, or "`N` rows"). Rows are 44 px and clickable.
- `RunSheet` (right sheet, `sm:max-w-xl`) opened by a row click, top to bottom:
  - Title "Run `N`", optional "attempt `N`", `StatusBadge`; description is the job name linking to `/jobs/<id>`.
  - Definition list: "Started", "Took" ("Running now" or "Did not start"), "Started by" ("Schedule", "Automatic retry" or person), "Ran as" (`Who`), "Ran" ("<ref> @ <revision>", mono), "Data read" (link "Analytical version `N`" to `/analytics/versions`, or "PostgreSQL, app / main, live", or "None").
  - Step timeline of five steps: "Queued", "Got a session slot", "Environment ready", "Ran", "Output saved". The failing step is replaced by "No session slot became free" (skipped), "Stopped while running" (cancelled) or "Failed while running" (failed).
  - Error box (mono, destructive border) when `run.error` is set.
  - "Parameters": name and resolved value per row, only when the job has params.
  - "Output" (succeeded runs only): for notebooks a card "Executed copy of the notebook" / "4 cells ran. Outputs are saved with the run; your notebook is not changed." with button "Open"; for queries a small result table (columns `region`, `revenue`) with footer "`N` rows. Kept with the run."
  - "Log": a mono `pre` assembled from run fields.
  - Footer buttons: "Stop run" (running or queued) and "Run again" (failed, skipped or cancelled).

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `StatusBadge`, `BackingTag` | shared (`components/common.tsx`) | Header and status |
| `Who` | shared (`components/access-parts.tsx`) | "Ran as" |
| Select, Table, Sheet, Button | ui | Filters, table, detail sheet |
| `RunsTable` | local (`RunsTable`) | Run table; props `runs`, `showJob?`; owns the open-run state |
| `RunSheet` | local (`RunSheet`) | Run detail sheet; props `run`, `onClose` |
| `useRuns` | local hook | "Stop run", "Run again" |
| Definition list (`dl` grid `auto 1fr`) | inline (proposed `KeyValueList`) | Run facts |
| Vertical step list with dots and connector | inline (proposed `Timeline`) | Run stages |
| Mono log block | inline (proposed `LogBlock`) | Run log |

### Interactions and states

- Both selects filter client-side; an empty result shows a single row "No runs match."
- The sheet re-reads the run from the store on each render, so a simulated run updates live while open.
- "Stop run": sets `cancelled` with error "Stopped by Maya Okafor." and toast "Run stopped".
- "Run again": starts a new manual run (see `useRuns`) and closes the sheet.
- "Open" on a notebook output closes the sheet and goes to `/notebooks/<name>`.
- Step progress is derived by `reached()`: succeeded = 5, queued or skipped = 1, everything else = 3.
- Simulated or canned: parameter placeholders resolve to fixed values ("2026-10-09", "2026-10-10T02:30:00Z", the run's version); the query output rows are a fixed four-row region table regardless of the query (a "Largest tables" run with `rows: 10` still shows those four rows and the footer "10 rows."); log lines are string templates ("environment revision 6 ready", "2 of 2 in use", "start window of 10 min").

### Data

- `useStore()`: `jobs`, `jobRuns`. Local state: `state` and `job` filters, the open run.
- `JobRun` and `Job` as in "Jobs list". `fmtDur(seconds)` gives "", "`N` s" or "`M` min `S` s"; `fmtN` formats versions.
- Local constants: `STEPS`, `BAR` (state to colour class).

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Run history with outputs, logs and the data version read | JB-03 | new | #297 | Tagged on the page header |
| Run now, pause, resume, stop, retry | JB-04 | new | #297 | Untagged; "Stop run" and "Run again" in the sheet |
| Parameters for notebooks and saved queries | JB-05 | new | #297 | Untagged here; resolved values shown in the sheet |

## New job

- **Route:** `/jobs/new` (example: `/jobs/new`)
- **Screenshot:** ![New job](../screenshots/jobs-new.png)
- **Source:** `prototype/src/pages/Jobs.tsx` (`JobCreate`, using local `JobForm`)
- **Screen IDs:** JB-01, JB-02, JB-05, JB-06, JB-07
- **Purpose:** Define a job: what runs, when, with which parameters and limits, under which service account, and who is told when it fails.

### Structure

- Padded page.
- `PageHeader`: title "New job", tag `BackingTag JB-01`, description "Nothing runs until you create the job. You can run it once by hand afterwards to check it before the first scheduled start."
- `JobForm`: two columns at `lg` (`minmax(0,1fr)` and a fixed 320 px), single column below.
- Left column, six `Section` cards in order:
  1. "What to run"
     - "Job name": mono `Input`, placeholder "nightly-revenue-report".
     - "Notebook or saved query": `Select`, placeholder "Choose what to run", grouped "Notebooks" (store notebooks) and "Saved queries" (`SAVED_QUERIES`).
     - "What it is for": `Textarea` (2 rows), placeholder "One line for whoever is paged when it fails."
     - After a task is chosen, two radio cards: "Run the version saved now" ("Revision `<rev>`. Later edits do not reach the job until you update it.") and "Always run the latest saved version" ("Anyone who can edit it changes what the job does.").
  2. "When to run" (tag JB-02)
     - Three radio cards: "On a schedule" / "At fixed times.", "When data arrives" / "After a sync publishes a new version.", "Only by hand" / "From here or the API."
     - Schedule: "Repeat" `Select` ("Every few minutes", "Every hour", "Every day", "On chosen weekdays", "Cron expression") followed by one conditional field: "Interval" (5, 10, 15, 30 minutes), "Minutes past the hour" (number 0 to 59), "At (UTC)" (time input, daily and weekly), "Expression (UTC)" (mono input). Weekly adds seven toggle buttons "Mon" to "Sun". Help: "Times are in UTC. If the server was off at a start time, the job runs once when it comes back, not once per missed time."
     - Pipeline: "Sync pipeline" `Select`, placeholder "Choose a pipeline"; items "<database> / <branch>" with the mode; continuous pipelines are disabled and suffixed ", publishes too often". Help: "The run reads exactly the version that triggered it. Continuous pipelines publish every few seconds, so use a schedule with them."
  3. "Parameters" (tag JB-05): description 'Read in the notebook as params["name"].' or "Used in the query as :name."; action "Add". Each row is a name `Input` (placeholder "name"), a value `Input` (placeholder "value") and a remove button. Help: "Filled in at start: {{ run.date }}, {{ run.started_at }}, {{ data.version }}." Empty text: "No parameters. The task runs exactly as saved."
  4. "Limits and retries": four selects in a 4-column grid: "Stop after" (5, 15, 30, 60, 120 minutes), "If it fails" ("Do not retry", "Retry once", "Retry twice", "Retry 3 times"), "Wait before a retry" (1, 5, 10, 30 minutes), "If the last run is still going" ("Skip this one", "Wait, then run").
  5. "Identity" (tag JB-06): description "A job runs as a service account, so it keeps working when people change teams and can only touch what that account was granted."; `SubjectPicker` limited to service accounts; then an access checklist of two or three lines with a success-coloured check or destructive-coloured cross, each failing line followed by a "Grant it" link.
  6. "When it fails" (tag JB-07): description "Tell someone after the last retry has failed, and again when the job recovers."; removable recipient chips or "Nobody is told. The failure is still shown on the jobs page."; `SubjectPicker` (groups, people and service accounts) plus button "Add".
- Right column: sticky `aside` card "Summary" (`top-16`): a sentence "Runs <ref> [on <engine>], <trigger text>, as <account>." or "Choose what to run"; "Next runs (UTC)" with up to three computed times; a note "Each run takes one of the two analytical session slots and reads one fixed version of the data from start to finish." for notebook and Spark tasks; a warning box "The service account is missing access. The job can be saved, but every run will be refused until it is granted."; submit button "Create job".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `BackingTag` | shared (`components/common.tsx`) | Header and the six form groups |
| `SubjectPicker` | shared (`components/access-parts.tsx`) | Service account picker and notification recipient picker |
| Input, Textarea, Label, Select (with groups), RadioGroup, Button | ui | Form fields |
| `JobForm` | local (`JobForm`) | Whole form; props `initial: Draft`, `submit: string`, `onSubmit(d)`, `taken: string[]` |
| Radio card (bordered label with title and sub-line) | inline (proposed `RadioCardGroup`) | Revision follow mode, trigger kind |
| Trigger and schedule fields | inline (proposed `TriggerEditor`) | "When to run" body |
| Name and value rows with add and remove | inline (proposed `KeyValueEditor`) | "Parameters" |
| Check and cross list with fix link | inline (proposed `AccessChecklist`) | "Identity" checks |
| Removable chips plus picker and "Add" | inline (proposed `SubjectChipList`) | "When it fails" |
| Sticky summary card with submit | inline (proposed `FormSummaryAside`) | Right column |

### Interactions and states

- Name validation: `^[a-z][a-z0-9-]{2,49}$` and not already taken. Errors: "A job with this name exists." or "Lowercase letters, digits and hyphens, at least 3 characters."
- Choosing a task sets `kind`, `ref`, `revision` (from `REVISIONS`, fallback "r1") and for queries the engine: saved queries in folder "Ops" or "Support" run on PostgreSQL, the rest on Spark.
- Switching the trigger kind resets its fields (schedule resets to daily at 02:00).
- "Wait before a retry" is disabled when retries is 0.
- Access checklist (from `useAccess().effective(runAs)`): role in the project (link `/access/roles`); for notebooks "May run notebooks" / "May not run notebooks" (link `/access/runs`); for notebook or Spark tasks "Can read `N` catalog tables" / "Cannot read any catalog table" (link `/access/catalog`), otherwise "Can read PostgreSQL data" / "Cannot read any PostgreSQL branch" (link `/access/data`).
- "Create job" is disabled until: valid name, a task, a run-as account, a pipeline when the trigger is "When data arrives", and at least one weekday for weekly schedules. Missing access only warns; it does not block.
- Submit: creates `job_<name with hyphens as underscores>` as `active`, toast "Job <name> created", navigates to `/jobs/<id>`.
- "Next runs (UTC)" comes from `nextRuns(trigger)`, computed against the fixed "now"; for cron it shows the single line "Worked out by the server from the expression".
- Prototype defect to avoid copying: on submit the stored `nextRun` is `nextRuns(trigger)[0]` with its first word removed (meant to drop the weekday), so a cron job is stored with `nextRun` "out by the server from the expression".

### Data

- `useStore()`: `notebooks`, `pipelines`, `databases`, `jobs`, `setJobs`. `useAccess()`: `effective`, `name`.
- `Draft = Omit<Job, 'id' | 'state' | 'created' | 'nextRun'>`; `BLANK` default draft (notebook task, pinned, daily 02:00, days `['Mon']`, 15 minutes, cron `0 2 * * 1-5`, timeout 30, retries 1, wait 5, overlap `skip`).
- `lib/jobs.ts`: `DAYS`, `REVISIONS` (ref to revision string), `describeTrigger`, `nextRuns`. `lib/data.ts`: `SAVED_QUERIES` (`{ id, folder, title, sql }`).
- `notify` stores bare ids with no principal or group marker.
- Hard-coded: created date "2026-10-10"; "After the next sync" as `nextRun` for pipeline triggers.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Jobs: run a notebook or saved query unattended, at a pinned or latest revision | JB-01 | new | #297 | Page header tag |
| Triggers: schedule, after a sync publishes, or by hand | JB-02 | new | #297 | "When to run" |
| Parameters for notebooks and saved queries | JB-05 | new | #297 | "Parameters" |
| Run a job as a service account | JB-06 | new | #297 | "Identity" |
| Tell people when a job fails and when it recovers | JB-07 | new | #298 | "When it fails" |

## Job detail (frame)

- **Route:** `/jobs/:id` and `/jobs/:id/:tab` (example: `/jobs/job_nightly`)
- **Screenshot:** ![Job detail (frame)](../screenshots/jobs-job_nightly.png)
- **Source:** `prototype/src/pages/Jobs.tsx` (`JobDetail`)
- **Screen IDs:** JB-03, JB-04
- **Purpose:** The header and tab bar shared by both job tabs: identify the job, pause or resume it, and run it now.

### Structure

- Padded page. `tab` defaults to `runs`, so `/jobs/job_nightly` shows the Runs tab.
- Header (custom markup, not `PageHeader`):
  - Left: `h1` with the job name in mono, `StatusBadge` (active or paused); the description; a meta line with "Runs" (`TaskLabel` linking to the notebook, `/analytics/sql` for Spark queries or `/sql` for PostgreSQL queries), "When" (`describeTrigger`), "As" (`Who`).
  - Right: outline button "Pause" or "Resume", primary button "Run now".
- `Tabs` (line variant, full-width bottom border): "Runs", "Settings". Changing tab navigates to `/jobs/<id>/<tab>`.
- Shell breadcrumb: "sales-analytics > Jobs > All jobs > <job name>".

### Components

| Component | Kind | Used for |
|---|---|---|
| `StatusBadge`, `ConfirmDelete` | shared (`components/common.tsx`) | Job state, delete confirmation (opened from the Settings tab) |
| `Who` | shared (`components/access-parts.tsx`) | "As" |
| Tabs, Button | ui | Tab bar and actions |
| `TaskLabel`, `useRuns`, `usePipelineName` | local | Task link, "Run now", trigger text |
| Resource header (title, status, meta line, actions) | inline (proposed `ResourceHeader`) | Same shape as the sync pipeline and database detail headers |
| URL-driven line tabs | inline (proposed `RouteTabs`) | Same `TabsList variant="line"` markup as `DatabaseDetail`, `SyncDetail`, `Catalog`, `Project` |

### Interactions and states

- Unknown job id: `Navigate` to `/jobs` (replace).
- Unknown tab value: the header and tab bar render with no tab selected and no content.
- "Pause" / "Resume": toggles state, toast "Job paused. Running work is not stopped." or "Job resumed".
- "Run now": same simulated run as on the list.

### Data

- `useStore()`: `jobs`, `setJobs`, `jobRuns`; route params `id`, `tab`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Run now, pause, resume, stop, retry | JB-04 | new | #297 | Untagged; header buttons |

## Job detail: Runs tab

- **Route:** `/jobs/:id/runs` (example: `/jobs/job_nightly/runs`)
- **Screenshot:** ![Job detail: Runs tab](../screenshots/jobs-job_nightly-runs.png)
- **Source:** `prototype/src/pages/Jobs.tsx` (`JobDetail`, `TabsContent value="runs"`)
- **Screen IDs:** JB-03, JB-04
- **Purpose:** Judge one job's reliability and duration and open any of its runs.

### Structure

- Frame as above, then a vertical stack (`gap-7`):
  - Stat strip (2 / 4 columns): "Success rate" ("`N`%" or "No runs"; sub "`N` finished runs"), "Typical duration" (median of succeeded runs; sub "Longest <dur>, limit `N` min"), "Last success" (start time or "Never"; sub "Read version `N`"), "Next run" ("Paused", `nextRun`, or "By hand only").
  - `Section` "Duration", description "One bar per run, oldest on the left.": a 112 px tall bar strip, one bar per run with `seconds > 0` (latest 24), height relative to the longest, coloured by state, tooltip "Run `N`, <started>" / "<state> in <duration>". Rendered only when there are at least two such runs.
  - Heading "Run history" with `BackingTag JB-03`, then `RunsTable` without the "Job" column (columns "Run", "Status", "Started (UTC)", "Took", "Started by", "Data version", "Detail") and its `RunSheet`.

### Components

| Component | Kind | Used for |
|---|---|---|
| `Stat`, `Section`, `BackingTag` | shared (`components/common.tsx`) | Stat strip, chart section, tag |
| Tabs, Tooltip, Table, Sheet | ui | Tab content, bar tooltips, runs |
| `RunsTable`, `RunSheet` | local | Same as "All runs" |
| Flex bar strip coloured by run state | inline (proposed `RunDurationBars`) | "Duration" chart (plain `div`s, not Recharts) |

### Interactions and states

- Row click opens `RunSheet` (see "All runs").
- A job with no runs shows "No runs" / "Never" stats, no chart, and the table row "No runs match."

### Data

- Derived in the component: `finished` (succeeded or failed), `okRate`, sorted `durs`, `chart`, `lastOk`.
- For `job_nightly`: 8 seeded runs, including three failed attempts of run 23.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Run history with outputs, logs and the data version read | JB-03 | new | #297 | Tagged beside "Run history" |
| Run now, pause, resume, stop, retry | JB-04 | new | #297 | Untagged |

## Job detail: Settings tab

- **Route:** `/jobs/:id/settings` (example: `/jobs/job_nightly/settings`)
- **Screenshot:** ![Job detail: Settings tab](../screenshots/jobs-job_nightly-settings.png)
- **Source:** `prototype/src/pages/Jobs.tsx` (`JobDetail`, `TabsContent value="settings"`)
- **Screen IDs:** JB-01, JB-02, JB-05, JB-06, JB-07
- **Purpose:** Edit every setting of an existing job, or delete it.

### Structure

- Frame as above, then:
  - `JobForm` exactly as on "New job" (same six sections and "Summary" aside), pre-filled from the job, submit label "Save changes".
  - Danger box (destructive-tinted border): "Delete this job" / "Its run history and saved outputs are removed with it." with outline button "Delete job".

### Components

| Component | Kind | Used for |
|---|---|---|
| `Section`, `BackingTag`, `ConfirmDelete` | shared (`components/common.tsx`) | Form groups, tags, delete |
| `SubjectPicker` | shared (`components/access-parts.tsx`) | Identity and recipients |
| Input, Textarea, Select, RadioGroup, Button | ui | Form |
| `JobForm` | local | The form (keyed by job id) |
| Bordered row with title, consequence and destructive button | inline (proposed `DangerZone`) | "Delete this job" |

### Interactions and states

- `taken` excludes the job's own name, so keeping the name is valid.
- "Save changes": patches the job, recomputes `nextRun` (null when paused), toast "Job saved" with description "Runs already in progress finish with the old settings."
- "Delete job": `ConfirmDelete` (typed name); confirming removes the job and navigates to `/jobs`.
- There is no dirty-state tracking or discard action; leaving the tab drops unsaved edits.

### Data

- Same as "New job"; `initial` is the stored `Job`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Jobs: pinned or latest revision, limits and retries | JB-01 | new | #297 | Untagged on this tab |
| Triggers | JB-02 | new | #297 | "When to run" |
| Parameters | JB-05 | new | #297 | "Parameters" |
| Run as a service account | JB-06 | new | #297 | "Identity" |
| Failure and recovery notifications | JB-07 | new | #298 | "When it fails" |

## Alerts

- **Route:** `/alerts` (example: `/alerts`; `/alerts?open=al_2041` opens a detail sheet on load)
- **Screenshot:** ![Alerts](../screenshots/alerts.png)
- **Source:** `prototype/src/pages/Alerts.tsx` (`Alerts`, default export)
- **Screen IDs:** AL-01, AL-03
- **Purpose:** See what in the project needs someone, acknowledge or mute it, and jump to the affected resource.

### Structure

- Padded page.
- `PageHeader`: title "Alerts", tag `BackingTag AL-01`, description "Things in this project that need someone: a pipeline that stopped, a job that failed, a backup that cannot be trusted. An alert closes by itself when the condition clears.", action outline link-button "Change what alerts" (to `/alerts/rules`).
- Stat strip (2 / 4 columns): "Open" (not resolved; sub "`N` acknowledged, `N` muted"), "Critical" (sub "Open now"), "Resolved" (sub "In the last 7 days", hard-coded), "Rules on" ("`N` of `M`"; sub "`N` places to send to").
- Filter row: segmented control "open" / "resolved" / "all" (rendered capitalised), `Select` "Area" ("Every area", "Sync", "Database", "Jobs", "Backups", "Analytics", "Services"), count "`N` alerts".
- Bordered table, 56 px rows, row click opens the sheet. Columns:
  - "Severity": `Sev` mark (filled square in the destructive colour for "critical", hollow square in the warning colour for "warning"; dimmed when resolved).
  - "Alert": title, with the `reading` underneath when present (for example "425 of 512 MiB").
  - "On": link to the resource (`alert.to`).
  - "Since": opened time.
  - "Status": `StatusBadge` plus "Muted until <time>", the acknowledger's name, or the resolved time.
  - Unlabelled actions (`w-56`), unresolved alerts only: ghost "Acknowledge" (open alerts) and a kebab menu with either "Unmute" or the label "Mute reminders for" with "1 hour", "1 day", "1 week"; separator; "Go to <resource>".
- Footnote: "Acknowledging says someone is on it and stops reminders. Muting stops reminders for a while without claiming it. Neither closes the alert: only the condition clearing does."
- Detail `Sheet` (right, `sm:max-w-lg`): title; `Sev` and `StatusBadge`; the `detail` paragraph; definition list "On", "Reading", "Opened", "Resolved", "Rule" (name linking to `/alerts/rules`, with the rule condition and threshold beneath), "Sent to" (destination names or "Nobody. Shown here only."); "What happened" event timeline; buttons "Acknowledge", "Mute for a day" or "Unmute", "Go to it" (unresolved alerts only).

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Stat`, `StatusBadge`, `BackingTag` | shared (`components/common.tsx`) | Header, stats, alert state |
| Button, Select, Table, DropdownMenu, Sheet | ui | Filters, list, row menu, detail |
| `Sev` | local (`Sev`) | Severity word plus shape; props `s`, `muted?` |
| `useActions` | local hook | `ack`, `mute`, `unmute` |
| Segmented button group | inline (proposed `SegmentedControl`) | open / resolved / all |
| Definition list | inline (proposed `KeyValueList`) | Sheet facts |
| Dot-and-line event list | inline (proposed `Timeline`) | "What happened" |
| Button plus kebab menu | inline (proposed `RowActions`) | Row actions |

### Interactions and states

- View filter: "open" shows `open` and `acknowledged`; "resolved" shows `resolved`; "all" shows everything. Area filters through the alert's rule.
- Empty rows: "Nothing is open. Everything being watched is healthy." (open view) or "No alerts match."
- "Acknowledge": state `acknowledged`, `ackBy` "Maya Okafor", clears any mute, appends an event, toast "Acknowledged" / "No more reminders are sent. It stays open until the condition clears."
- Mute: sets `mutedUntil` to a fixed timestamp ("Oct 10, 15:05", "Oct 11, 14:05", "Oct 17, 14:05"), appends an event, toast "Muted for <duration>". "Unmute" clears it with no toast.
- `?open=<id>` is read once from `window.location.hash` when the component mounts; it is not reactive to later URL changes while the page stays mounted.
- Nothing here resolves an alert; resolved alerts exist only in seed data.

### Data

- `useAlerts()`: `alerts`, `rules`, `destinations`, `setAlerts`.
- `Alert`: `{ id, rule (rule id), title, resource, to (route), severity: 'critical'|'warning', state: 'open'|'acknowledged'|'resolved', opened, resolved?, detail, reading?, ackBy?, mutedUntil?, events: { at, text }[] }`. Seven seeded alerts (`al_2041`, `al_2038`, `al_2040`, `al_2042`, `al_2039`, `al_2031`, `al_2027`).
- Local constant `AREAS`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Open and resolved alerts for a project, with the resource each concerns | AL-01 | new | #298 | Page header tag |
| Acknowledge and mute an alert | AL-03 | new | #298 | Untagged in code |

## Alert rules

- **Route:** `/alerts/rules` (example: `/alerts/rules`)
- **Screenshot:** ![Alert rules](../screenshots/alerts-rules.png)
- **Source:** `prototype/src/pages/Alerts.tsx` (`AlertRules`)
- **Screen IDs:** AL-02, AL-05
- **Purpose:** Choose which built-in conditions are watched, their threshold and severity, and where each is sent.

### Structure

- Padded page.
- `PageHeader`: title "Alert rules", tag `BackingTag AL-02`, description "What this project watches for. The conditions are built in; you choose which are on, where the line is, how serious each is, and who hears about it."
- Six flush `Section`s in fixed order "Sync", "Database", "Jobs", "Backups", "Analytics", "Services". Each holds a header-less table with one row per rule, four cells:
  1. `Switch` (on or off).
  2. Rule name (with a compact `BackingTag AL-05` when `rule.history`), then the condition sentence with an inline threshold `Select` when the rule has a value (options "`N` <unit>").
  3. Severity `Select` (`w-32`): "Critical", "Warning".
  4. Destinations `DropdownMenu` trigger (`w-56`, outline): joined destination names or "Console only"; menu label "Also send to", one checkbox item per destination, separator, "Manage destinations" (to `/alerts/destinations`).
- Dashed note "Your own conditions": explains that checks on your own data should be a saved query run as a job (link "job" to `/jobs`) that fails when the check fails.

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `BackingTag` | shared (`components/common.tsx`) | Header, area groups, tags |
| Switch, Select, DropdownMenu (checkbox items), Table, Button | ui | Rule controls |
| Rule row (switch, sentence with inline threshold, severity, recipients) | inline (proposed `RuleRow`) | Every rule |
| Multi-select dropdown with summary label | inline (proposed `MultiSelectMenu`) | Destinations per rule |
| Dashed explanatory note | inline (proposed `UnavailableNote`) | "Your own conditions" |

### Interactions and states

- Every control writes straight to context state; there is no save step and no toast.
- A disabled rule dims its text cell and disables the threshold, severity and destinations controls.
- Checkbox items keep the menu open (`onSelect` prevented).

### Data

- `useAlerts()`: `rules`, `setRules`, `destinations`.
- `Rule`: `{ id, area: 'Sync'|'Database'|'Jobs'|'Backups'|'Analytics'|'Services', name, when, unit?, value?, options?: number[], severity, enabled, notify: string[] (destination ids), history?: boolean }`. Twelve seeded rules: `sync-lag`, `sync-failed`, `sync-budget`, `db-storage`, `db-conn`, `job-failed`, `job-skipped`, `backup-failed`, `backup-stale`, `slots-full`, `svc-down`, `idp-down`.
- Rules with `history: true` (tagged AL-05): `sync-lag`, `db-conn`, `slots-full`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Built-in rules: turn on or off, set the threshold, severity and recipients | AL-02 | new | #298 | Page header tag |
| Rules that depend on a reading over time (lag, connections, session slots) | AL-05 | new | #298, #247, #267 | Compact tag on three rules |

## Alert destinations

- **Route:** `/alerts/destinations` (example: `/alerts/destinations`)
- **Screenshot:** ![Alert destinations](../screenshots/alerts-destinations.png)
- **Source:** `prototype/src/pages/Alerts.tsx` (`AlertDestinations`)
- **Screen IDs:** AL-04
- **Purpose:** Manage where alerts are delivered outside the alert list, test a destination, and review recent deliveries.

### Structure

- Padded page.
- `PageHeader`: title "Destinations", tag `BackingTag AL-04`, description "Where alerts go besides this console. Each rule chooses which destinations it uses.", action "Add destination" (Plus).
- Bordered table, 56 px rows. Columns: "Destination" (kind icon tile, name, kind label "Webhook", "Email" or "In the console"), "Sends to" (mono target, truncated), "Used by" ("`N` rule(s)"), "Last delivery", "Status" (`StatusBadge` "healthy" or "failed"), actions (`w-40`): ghost "Send test" and a kebab menu with "Remove" (destructive).
- Two-column block at `lg` (`1fr` and 420 px):
  - Left: flush `Section` "Recent deliveries", description "A failed delivery is retried for an hour, then recorded as failed." Table columns "When", "Alert" (prefixed "Opened: ", "Resolved: " or "Test: "), "To", "Result" (destructive colour when not ok).
  - Right: heading "What a webhook receives", a paragraph on what the message contains, and a `CodeBlock` with a sample JSON payload.
- Dialog "Add a destination" (description "It receives nothing until a rule is set to send to it."): three radio cards "Webhook", "In the console", "Email"; "Name" input; then by kind: "Address" (mono, placeholder "https://", help "Must be https and reachable from the server. Works with chat and paging tools that accept incoming webhooks."), "Address" (email, warning "Email needs a mail server set up by the operator. This server has none, so deliveries will fail."), or "Group" select (help "Members see the alert on their bell when they are signed in. Nothing is sent outside."). Footer "Cancel", "Add".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `StatusBadge`, `CodeBlock`, `BackingTag` | shared (`components/common.tsx`) | Header, deliveries, health, payload sample |
| Button, Table, DropdownMenu, Dialog, RadioGroup, Input, Label, Select | ui | List and add dialog |
| Icon tile plus two-line label | inline (proposed `IconLabel`) | "Destination" cell |
| Radio card with icon | inline (proposed `RadioCardGroup`) | Destination kind |
| Delivery log table | inline (proposed `EventTable`) | "Recent deliveries" |

### Interactions and states

- "Send test": prepends a delivery row and updates the destination. Webhook: "200 OK in 88 ms", toast "Test delivered to <name>". In-console group: "Shown in the console". Email always fails: result "Email is not set up on this server", state `failing`, error toast "Could not deliver to <name>".
- "Remove": immediate, no confirmation; also strips the destination from every rule; toast "<name> removed" with "`N` rules no longer send to it." when it was in use.
- Add dialog validation: name required; webhook target must match `https://...`; email must look like an address; a group must be chosen. Choosing a group pre-fills an empty name. "Add" appends the destination with `last: 'Never'` and toasts "<name> added" / "Send a test to check it."

### Data

- `useAlerts()`: `destinations`, `deliveries`, `rules` and their setters. `useAccess()`: `groups` for the group select.
- `Destination`: `{ id, kind: 'webhook'|'email'|'people', name, target, state: 'ok'|'failing', last }` (seed: `ds_ops`, `ds_platform`, `ds_finance`).
- `Delivery`: `{ id, at, alert, destination (name), what: 'Opened'|'Resolved'|'Test', result, ok }` (seven seeded).
- Local constants: `KIND` (icon and label per kind), `SAMPLE` (payload text, hard-coded).

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Destinations: webhook, email and in-console groups, with a delivery log and test send | AL-04 | new | #298 | Page header tag |

## Alert bell (top bar)

- **Route:** none; rendered by the shell on every route except `/home`, `/admin/*` and `/welcome/*` (example: `/alerts`)
- **Screenshot:** ![Alert bell (top bar)](../screenshots/alerts.png)
- **Source:** `prototype/src/pages/Alerts.tsx` (`AlertBell`), placed in `prototype/src/App.tsx` (top bar, between the search button and the theme toggle)
- **Screen IDs:** AL-01
- **Purpose:** Show how many alerts nobody has acknowledged or muted, and jump to one.

### Structure

- Ghost icon button (Bell) with a destructive-coloured count badge when `unseen.length > 0`; `aria-label` "`N` alerts need attention".
- `Popover` (`w-96`, aligned end): header "Needs attention" and "`N` open"; scrollable list (max 320 px) of items showing title, `Sev`, resource and opened time; footer ghost button "All alerts".
- The shell also shows the same count as a badge on the "Alerts" sidebar section (`App.tsx:241`).

### Components

| Component | Kind | Used for |
|---|---|---|
| Popover, Button | ui | Bell and panel |
| `Sev` | local (`Sev`) | Severity in each item |
| Count badge on an icon button | inline (proposed `CountBadge`) | Bell and sidebar count |

### Interactions and states

- Clicking an item closes the popover and navigates to `/alerts?open=<id>`; "All alerts" goes to `/alerts`.
- Empty state: "Nothing needs attention."

### Data

- `useAlerts().unseen`: alerts with `state === 'open'` and no `mutedUntil`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Open and resolved alerts for a project | AL-01 | new | #298 | Untagged on the bell itself |

## Roles

- **Route:** `/access/roles` (example: `/access/roles`)
- **Screenshot:** ![Roles](../screenshots/access-roles.png)
- **Source:** `prototype/src/pages/Access.tsx` (`Roles`)
- **Screen IDs:** AC-06, AC-06b, AC-11
- **Purpose:** Decide who can open the project and at which of the three fixed roles, and check what one person can effectively do.

### Structure

- Padded page.
- `PageHeader`: title "Roles" (no tag); description "Who can work in sales-analytics. A role opens the project; data, run and catalog permissions decide what they can touch inside it." with links to `/access/data`, `/access/runs`, `/access/catalog`; actions: `Revision` chip ("Policy revision `N`" with tooltip), outline "Check someone’s access" (Search icon), primary "Add people" (Plus).
- Three role cards (`md:grid-cols-3`): "Viewer", "Editor", "Administrator", each with "`N` assigned", a summary line and a bullet list of what the role can do (`ROLE_INFO`).
- Flush `Section` "Assignments", description "`N` people reach this project, directly or through a group. When someone holds more than one role, the highest applies.", action: disabled ghost button "New custom role" with `BackingTag AC-06b`.
  - Table columns: "Who" (`Who`, plus a "you" chip for the signed-in user), "Reaches" ("`N` people" for a group, "Direct" otherwise), "Role" (`Select` with the three roles), remove button (X).
- Dialog "Add people to sales-analytics": description "Prefer a group: access then follows who is in the team, and you never edit this list when someone joins or leaves."; "Who" `SubjectPicker` (excludes existing assignees); "Role" as three radio cards (label plus summary); footer "Cancel", "Add".
- Sheet "Check someone’s access" (tag AC-11): description "Everything one person or service account can do in sales-analytics, and which assignment gives it to them."; `SubjectPicker` limited to principals; then `EffectiveAccess` in a bordered box, or the dashed placeholder "Choose a person to see their access."

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `BackingTag` | shared (`components/common.tsx`) | Header, assignments, tags |
| `Who`, `SubjectPicker`, `EffectiveAccess` | shared (`components/access-parts.tsx`) | Subject cells, pickers, access explanation |
| Button, Select, Table, Dialog, RadioGroup, Label, Sheet, Tooltip | ui | Controls |
| `Revision` | local (`Revision`) | Policy revision chip with tooltip; reused by all four policy pages in this file |
| Role description card | inline (proposed `RoleCard`) | Three cards |
| Radio card | inline (proposed `RadioCardGroup`) | Role choice in the dialog |
| Small outlined marker ("you") | inline (proposed `Chip`) | Current user marker |

### Interactions and states

- Changing a role or removing an assignment applies at once through `change('policy.role', ...)`: the policy revision increments, an access-log entry is written, and a toast confirms ("<name> is now <role>", "<name> removed from sales-analytics").
- Last-administrator guard: when exactly one administrator binding exists, its role select and remove button are disabled (button title "A project needs at least one administrator").
- "Add": appends the binding, closes the dialog, toast "<name> added as <role>". Disabled until someone is picked.
- `Revision` tooltip: "Every access change in this project makes a new revision. A change is refused if someone else changed the policy first, so two administrators never overwrite each other." The refusal itself is not simulated.

### Data

- `useAccess()`: `roles: RoleBinding[]` (`{ subject: { kind: 'principal'|'group', id }, role: 'viewer'|'editor'|'administrator' }`), `groups`, `principals`, `policy: number`, `change`, `name`.
- Constants from `lib/access.tsx`: `ROLE_INFO`, `PROJECT` ("sales-analytics"), `ME`. Local `ROLE_IDS`.
- Seed: six bindings (Maya as administrator; groups platform-engineers and analysts as editor; finance as viewer; nightly-reports viewer; ci-deploy editor).

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Project roles: viewer, editor, administrator for a person or group | AC-06 | live |  | Untagged (live tags never render) |
| Custom roles | AC-06b | new | #305 | Disabled "New custom role" button |
| Explain one person's access and where it comes from | AC-11 | new | #309 | "Check someone’s access" sheet |

## Data permissions

- **Route:** `/access/data` (example: `/access/data`)
- **Screenshot:** ![Data permissions](../screenshots/access-data.png)
- **Source:** `prototype/src/pages/Access.tsx` (`DataPermissions`)
- **Screen IDs:** AC-07, AC-07b
- **Purpose:** Grant and revoke the nine data capabilities per database branch for people, groups and service accounts.

### Structure

- Padded page.
- `PageHeader`: title "Data permissions", tag `BackingTag AC-07`, description "What each person, group or service account can do with a database, one branch at a time. A role alone gives no access to rows."; actions: `Revision` chip and a "Database" `Select` (`w-44`, small `bg-oltp` square marker; defaults to `app`).
- One block per branch of the chosen database (`gap-7`):
  - Header line: branch name in mono, a "default" chip on the default branch, then "`N` with access" or "Nobody has access"; right-aligned outline button "Grant access".
  - Permission matrix (only when the branch has grants), horizontally scrollable:
    - Header row 1: "Who" (spans two rows), three column groups "Rows", "Sharing", "Sync" (three columns each), blank.
    - Header row 2: the nine capability labels, each with a dotted underline and a help tooltip: "Read", "Write", "Change schema" (Rows); "Copy from", "Receive", "Publish" (Sharing); "See sync", "Run sync", "Manage sync" (Sync).
    - Body: one row per grantee: `Who`, nine `Checkbox` cells, remove button (X).
- Dashed note "Direct PostgreSQL connections" with `BackingTag AC-07b`.
- Dialog "Grant access to <db> / <branch>": description "They start with Read. Tick more permissions in the table afterwards."; "Who" `SubjectPicker` (excludes existing grantees on that branch); footer "Cancel", "Grant read".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `BackingTag` | shared (`components/common.tsx`) | Header and tags |
| `Who`, `SubjectPicker` | shared (`components/access-parts.tsx`) | Grantee cells and picker |
| Select, Button, Table, Checkbox, Tooltip, Dialog, Label | ui | Controls |
| `Revision` | local (`Revision`) | Policy revision chip |
| Subject by capability checkbox grid with grouped headers | inline (proposed `PermissionMatrix`) | Per-branch matrix |
| Branch block header (name, default chip, count, action) | inline (proposed `Section` variant) | Does not use the shared `Section` |
| Dashed "not available" note | inline (proposed `UnavailableNote`) | Direct PostgreSQL connections |

### Interactions and states

- Each checkbox applies immediately through `change('policy.data_grant', ...)` (revision bump plus access-log entry); no toast, no review step.
- Removing a row and "Grant read" also apply immediately without a toast.
- Branches without grants show only their header line and "Grant access".
- The database select is local state on this page; it does not follow the shell's selected database.

### Data

- `useAccess()`: `data: DataGrant[]` (`{ subject, db, branch, caps: Capability[] }`), `change`, `name`. `useStore()`: `databases`, `branches`.
- `CAPS` (`lib/access.tsx`): nine `{ id, label, group: 'Rows'|'Sharing'|'Sync', help }` with ids `read`, `write`, `ddl`, `copy_source`, `receive`, `share`, `read_sync`, `execute_sync`, `manage_sync`.
- Seed grants exist on `app / main`, `app / staging`, `app / feature/loyalty-points` and `billing / main`.
- Column-group borders assume three capabilities per group (`i % 3`), hard-coded.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Data permissions per branch (nine capabilities) | AC-07 | api |  | Page header tag; server has `set_data_grant` |
| Direct PostgreSQL connections under a person's own identity | AC-07b | new | #306 | Dashed note |

## Run permissions

- **Route:** `/access/runs` (example: `/access/runs`)
- **Screenshot:** ![Run permissions](../screenshots/access-runs.png)
- **Source:** `prototype/src/pages/Access.tsx` (`RunPermissions`)
- **Screen IDs:** AC-08
- **Purpose:** Control who may run notebooks, stop other people's runs, or run one saved notebook revision as another identity.

### Structure

- Padded page.
- `PageHeader`: title "Run permissions", tag `BackingTag AC-08`, description "Who may run notebooks on the server, stop other people’s runs, or run a notebook under another identity. Runs execute in an isolated sandbox with no outside network."; actions: `Revision` chip, primary "Grant permission".
- Three flush `Section`s (title and help text from `RUN_INFO`): "Run notebooks", "Stop anyone’s run", "Run as another identity".
  - First two: header-less table, each row `Who` plus a remove button.
  - "Run as another identity": header "Who", "Runs as", "Only this saved revision" (mono "<notebook> @ <revision>"), remove.
  - Empty row: "Nobody has this permission."
- Footnote explaining that running as another identity is tied to one saved revision.
- Dialog "Grant a run permission" (description "Applies in sales-analytics only."): "Who" `SubjectPicker`; "Permission" `Select` with help text; when "Run as another identity" is chosen: "Runs as" `SubjectPicker` (principals only, excluding "Who") and "Notebook revision" `Select` (placeholder "Choose a saved notebook", items show the notebook name and "current revision"). Footer "Cancel", "Grant".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `BackingTag` | shared (`components/common.tsx`) | Header and the three groups |
| `Who`, `SubjectPicker` | shared (`components/access-parts.tsx`) | Subjects |
| Button, Table, Dialog, Select, Label | ui | Controls |
| `Revision` | local (`Revision`) | Policy revision chip |
| Subject list with remove, grouped by permission | inline (proposed `GrantList`) | Each section body |

### Interactions and states

- "Grant" is disabled until "Who" is set and, for act-as, both "Runs as" and "Notebook revision" are set. It applies through `change('policy.grant', ...)` with no toast. Duplicate grants are not prevented.
- Remove applies immediately through `change`.

### Data

- `useAccess()`: `runs: RunGrant[]` (`{ id, subject, grant: 'execute'|'stop_any'|'act_as', as?: principal id, source?: string }`), `change`, `name`. `useStore()`: `notebooks`.
- `RUN_INFO`: label and help per grant kind.
- Hard-coded: the notebook revision list `['4e1a09c', 'b72d5f1', '0c9e3a8', 'd15f7b2']` indexed by notebook position (it duplicates `REVISIONS` in `lib/jobs.ts`).

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Run permissions: run, stop anyone's run, run as another identity | AC-08 | api |  | Page header tag; server has `set_grant` |

## Catalog grants

- **Route:** `/access/catalog` (example: `/access/catalog`)
- **Screenshot:** ![Catalog grants](../screenshots/access-catalog.png)
- **Source:** `prototype/src/pages/Access.tsx` (`CatalogGrants`)
- **Screen IDs:** AC-09, AC-09b (related: UC-07)
- **Purpose:** Choose which analytical tables of the project's publication each subject may query, then review the changes as a plan and apply them together.

### Structure

- Padded page.
- `PageHeader`: title "Catalog grants", tag `BackingTag AC-09`, description "Which analytical tables each person, group or service account may query. Grants are made on a publication and enforced by the catalog for every reader, in notebooks and Spark SQL alike."; actions: `Revision` chip, outline "Add someone".
- Publication line: small `bg-olap` square marker and publication name in mono (`sales_analytics.app`), "Publication revision `N`", link "Manage publication" (to `/catalog/publications`).
- Permission matrix (bordered table): "Who" column, then one mono column per table (`customers`, `orders`, `order_items`); one row per subject with a `Checkbox` per table. Cells that differ from the saved state get a warning-tinted background (`bg-warning/10`).
- Footnote: "A grant gives read access to a whole table. Changes are collected, reviewed as a plan, and applied together."
- Sticky bottom bar (only with pending changes): "`N` unapplied change(s). Nothing has changed for readers yet." with "Discard" and "Review plan".
- Dashed note "Row filters and column masks" with `BackingTag AC-09b`.
- Dialog "Review the plan": description "For publication <name>, revision `N`. The plan is refused if the publication changes before you apply it."; scrollable list of lines "Grant <table> to <who>" (success colour) or "Revoke <table> from <who>" (destructive colour); footer "Back", "Apply `N` change(s)".
- Dialog "Add someone to the grant table": description "They get a row with no tables ticked. Tick tables, then review the plan."; "Who" `SubjectPicker`; footer "Cancel", "Add row".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `BackingTag` | shared (`components/common.tsx`) | Header and tags |
| `Who`, `SubjectPicker` | shared (`components/access-parts.tsx`) | Subjects |
| Button, Table, Checkbox, Dialog, Label | ui | Controls |
| `Revision` | local (`Revision`) | Policy revision chip |
| Subject by table checkbox grid with dirty cells | inline (proposed `PermissionMatrix`, draft mode) | Grant table |
| Sticky pending-changes bar | inline (proposed `PendingChangesBar`) | Unapplied count, discard, review |
| Plan dialog with grant and revoke lines | inline (proposed `PlanReviewDialog`) | Plan-then-apply review |

### Interactions and states

- Unlike the other access pages, ticking a box changes only a local draft. `changes` is the diff between the saved grants and the draft.
- "Discard" drops the draft. "Review plan" opens the dialog.
- "Apply": one `change('catalog.grant', '<N> changes on <publication>', ...)` call replaces the publication's grants (subjects left with no tables are dropped), clears the draft, toast "`N` catalog change(s) applied".
- "Add row" adds an empty draft row; a new row with no ticks produces no change and vanishes on apply or discard.
- The refusal described in the dialog (publication changed underneath) is not simulated.

### Data

- `useAccess()`: `catalog: CatalogGrant[]` (`{ subject, publication, tables: string[] }`), `change`, `name`. `useStore()`: `publications` (only `publications[0]` is used: `{ id, name, revision, ... }`). `OWN_TABLES` from `lib/data.ts` supplies the table names.
- Local state: `draft: Record<subjectKey, string[]> | null`, `review`, `add`, `who`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Catalog grants per table, planned then applied | AC-09 | api |  | Page header tag; server has `catalog governance plan` and `apply` |
| Row filters and column masks | AC-09b | new | #307 | Dashed note |
| Table permissions by person or group (Catalog section) | UC-07 | live |  | Not tagged here; backing.ts says SELECT grants exist in the governed server profile through reviewed sharing plans |

## Secrets

- **Route:** `/access/secrets` (example: `/access/secrets`)
- **Screenshot:** ![Secrets](../screenshots/access-secrets.png)
- **Source:** `prototype/src/pages/Secrets.tsx` (`Secrets`, default export)
- **Screen IDs:** SC-01, SC-02, SC-03, SC-04
- **Purpose:** Store write-only credentials for notebooks and jobs, control who may use or manage each, and see where and when each was read.

### Structure

- Padded page.
- `PageHeader`: title "Secrets", tag `BackingTag SC-01`, description "Passwords, tokens and keys that notebooks and jobs in sales-analytics need for other systems. A value goes in once and can never be read back here; code reads it by name while it runs.", action "New secret" (Plus).
- One warning-toned banner per secret that is declared but has no value: "<NAME> is required but has no value" with `BackingTag SC-04`, the declaring source, "Runs that read it will fail until it is set.", and button "Set value".
- Stat strip (2 / 4 columns): "Secrets" (count with a value; sub "`N` required and not set" or "All required ones are set"), "Used in the last day", "Never used" (sub "Candidates to delete"), "Oldest value" ("May 14" / "GEOCODER_API_KEY, 149 days", hard-coded).
- Bordered table, 56 px rows, row click opens the sheet. Columns: "Name" (lock icon, mono name, description beneath), "Used by" ("`N` place(s)" or "Nothing"), "Who may use it" (comma-joined names or "Nobody"), "Value set" (date, setter and "replaced `N` time(s)", or warning-coloured "Not set"), "Last used" (or "Never"), kebab menu: "Replace value" or "Set value", "Who may use it", separator, "Delete".
- Two-column block at `lg`:
  - Left: "Reading a secret" with `BackingTag SC-02`, explanatory paragraph, `CodeBlock` with a Python example (`secrets.get(...)`, printed value shown as asterisks).
  - Right: "What stays out" with three bullets, and a dashed note "Runs cannot call out yet".
- Detail `Sheet` (`sm:max-w-lg`): mono title with key icon; description (or "No description."); a value box showing masked dots with "Set <date> by <who>. Version `N`." (or "No value yet") and button "Replace" or "Set value"; "Who may use it" (tag SC-03): rows of `Who`, level `Select` ("Use in code", "Use and manage") and remove, an empty line "Nobody. Code that asks for it is refused.", then an add row (`SubjectPicker`, level `Select`, "Add") and a help line; "Used by": links to jobs and notebooks or "No notebook or job declares this secret."; "Recent reads" (compact tag SC-03): rows of actor (`Who`, optional "as <who>"), where and when, or "Never read."; button "Delete secret".
- Dialog "New secret" / "New value for <NAME>": "Name" (new only; mono; placeholder "PAYMENTS_API_KEY"), "Value" (`Textarea`, 3 rows, masked with `-webkit-text-security: disc`, placeholder "Paste the value", help "Up to 64 KiB. Stored encrypted; the key is kept outside the project’s database."), "What it is for" (new only; placeholder "Which system, and who owns it there"). Footer "Cancel" and "Store secret" or "Replace value".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Stat`, `CodeBlock`, `ConfirmDelete`, `BackingTag` | shared (`components/common.tsx`) | Header, stats, example, delete, tags |
| `Who`, `SubjectPicker` | shared (`components/access-parts.tsx`) | Grantees, readers, picker |
| Button, Table, DropdownMenu, Sheet, Dialog, Input, Textarea, Label, Select | ui | Controls |
| Warning banner with action | inline (proposed `Callout`) | Required-but-missing secrets |
| Masked value box with replace action | inline (proposed `WriteOnlyValue`) | Sheet value row |
| Subject rows with level select, remove and add row | inline (proposed `GrantList`) | "Who may use it" |
| Actor "as" on-behalf-of pair | inline (proposed `ActorAs`) | "Recent reads" (same markup as the audit table) |
| Write-only value dialog | inline (proposed `SecretValueDialog`) | New and replace |

### Interactions and states

- Write-only: no control ever reveals a stored value; replacing is the only change. Dialog descriptions: "You will not be able to see the value again after saving." (new) and "The old value stops working for runs that start from now on. Runs already in progress keep the value they read." (replace).
- Name input upper-cases and replaces invalid characters with `_` while typing; valid names match `^[A-Z][A-Z0-9_]{2,63}$` and are unique. Errors: "A secret with this name exists." or "Capital letters, digits and underscores, starting with a letter." Submit needs a valid name and a non-empty value.
- "Store secret": prepends the secret with Maya as manager, toast "<NAME> stored" / "The value cannot be read back here. Grant who may use it.", then opens its sheet. "Replace value": bumps `versions`, toast "<NAME> has a new value" / "Runs that start from now on read the new value."
- Grant level changes, removals and additions in the sheet apply immediately with no toast and no audit entry.
- Delete: `ConfirmDelete` (kind "secret") with a consequence naming the jobs and notebooks that read it, or "Nothing declares this secret. The value cannot be recovered."
- All secret state is `useState` inside this page; it resets when the page unmounts.

### Data

- Local `SEED: Secret[]` (not in the store): `WAREHOUSE_EXPORT_TOKEN`, `FEATURE_STORE_KEY`, `GEOCODER_API_KEY`, `REPORT_SMTP_PASSWORD` (declared, no value).
- `Secret`: `{ name, description, set: boolean, updated, updatedBy, versions: number, lastUsed: string|null, grants: { subject, level: 'use'|'manage' }[], usedBy: { label, to }[], uses: { at, by, as?, where }[], required?: string }`.
- `useAccess()`: `name` only. `PROJECT`, `subjectKey`, `parseSubject` from `lib/access.tsx`.
- Hard-coded: the "Oldest value" stat; "Used in the last day" matches `lastUsed` prefixes "Oct 10" and "Oct 9"; setter "Maya Okafor" and date "Oct 10".

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Secret store: create, replace and delete write-only values | SC-01 | new | #299 | Page header tag |
| Read a secret by name in a notebook or job, redacted in outputs and logs | SC-02 | new | #299 | "Reading a secret" |
| Who may use and who may manage each secret, and a record of every read | SC-03 | new | #299 | Sheet: "Who may use it" and "Recent reads" |
| A project declares the secret names it needs; missing ones are reported | SC-04 | new | #299 | Warning banner |

## Access log

- **Route:** `/access/audit` (example: `/access/audit`)
- **Screenshot:** ![Access log](../screenshots/access-audit.png)
- **Source:** `prototype/src/pages/Access.tsx` (`ProjectAudit`), body in `prototype/src/components/access-parts.tsx` (`AuditTable`)
- **Screen IDs:** AC-10, AC-10b
- **Purpose:** Review every access change, saved revision, run and denied attempt in the project.

### Structure

- Padded page.
- `PageHeader`: title "Access log", tag `BackingTag AC-10`, description "Every access change, saved revision and run in sales-analytics, with who did it, on whose behalf, and attempts that were refused."
- `AuditTable scope="project"`:
  - Filter row: search `Input` (placeholder "Search actor, action or target", `w-72`), "Action type" `Select` ("All actions" plus only those areas present in the data, from "Access changes", "Data", "Runs", "Saved work", "Catalog", "Sign-in", "People", "Groups", "Service accounts"), "Outcome" `Select` ("Any outcome", "Allowed", "Denied"), `BackingTag AC-10b`, right-aligned outline "Export" (Download icon).
  - Bordered table, 44 px rows. Columns: "Entry" (sequence number), "When", "Who" (`Who`, plus "as <who>" when acting for another identity), "Action" (mono, for example `policy.role`), "Target", "Policy" (revision, right-aligned; project scope only), "Outcome" ("Allowed" muted or "Denied" in the destructive colour).
  - Footnote: "Entries are numbered in order and cannot be edited. Denied attempts are recorded as well as allowed ones."

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `BackingTag` | shared (`components/common.tsx`) | Header and tags |
| `AuditTable`, `Who` | shared (`components/access-parts.tsx`) | Whole body |
| Input, Select, Button, Table | ui | Filters and list |

### Interactions and states

- Search matches actor name, action and target (case-insensitive). The action-type filter is a prefix match on `action`. All client-side.
- Empty row: "No entries match."
- "Export": toast "Exported `N` entries" / "The export is a signed file. Acknowledge it to let older entries be trimmed." No file is produced.
- The log grows live: every `change()` on the other access pages prepends an entry with `at: 'Just now'`.
- No paging and no entry detail view.

### Data

- `useAccess().audit` filtered by `scope === 'project'`.
- `AuditEvent`: `{ seq, at, scope: 'installation'|'project', actor (principal id), as?, action, target, policy?, denied? }`. Eight seeded project entries; actions seen: `execution.admit`, `data.write`, `source.save`, `policy.data_grant`, `policy.role`, `execution.cancel`, `catalog.grant`, `data.ddl`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Audit log for the installation and for each project, with export | AC-10 | api |  | Page header tag |
| Audit log: time, search and filters | AC-10b | new | #308 | Tag in the filter row; backing.ts says the project listing returns 200 entries at a time with no timestamps or filters |

## People

- **Route:** `/admin/people` (example: `/admin/people`)
- **Screenshot:** ![People](../screenshots/admin-people.png)
- **Source:** `prototype/src/pages/Admin.tsx` (`People`)
- **Screen IDs:** AC-02, AC-02b, AC-11
- **Purpose:** See everyone who can sign in to the installation, manage their groups, review their effective access, and disable or enable sign-in.

### Structure

- Padded page (administration shell).
- `PageHeader`: title "People" (no tag), description "Everyone who can sign in to this installation. A person appears here the first time they sign in through your identity provider; what they can do is set in each project.", action "Invite person" (UserPlus).
- Stat strip (2 / 4 columns): "People" (sub "`N` active"), "Disabled" (sub "Cannot sign in"), "Groups", "Service accounts".
- Search `Input` (placeholder "Search people", `w-72`).
- Bordered table, 52 px rows, row click opens the sheet. Columns: "Person" (`Who` with email, "you" chip), "Groups" (`GroupChips` or "None"), "Last sign-in" (with compact `BackingTag AC-02b`; "Never" when unknown), "Status" (`StatusBadge` active, disabled or invited), kebab menu: "View access", separator, "Disable sign-in" or "Enable sign-in".
- Footnote "Disabling a person ends their sessions at once and keeps their roles and grants, so enabling them restores the same access." followed by `BackingTag AC-02`.
- Detail `Sheet` (`sm:max-w-lg`): title name, description email; definition list "Status", "First signed in" (date or "Not yet"), "Identity provider" (issuer URL), "Subject" (provider subject or "Assigned at first sign-in"); note "Identity is the provider’s subject, not the email address. Changing someone’s email never changes what they can do."; "Groups": removable list (or "Not in any group.") plus a `Select` "Add to a group" and "Add"; "What they can do" (tag AC-11) with `EffectiveAccess`; button "Disable sign-in" or "Enable sign-in".
- Dialog "Invite a person" (tag AC-02b): description "Give someone groups before they first sign in. They still sign in through your identity provider; the invitation only prepares their access."; "Work email" input (placeholder "name@example.com"); footer "Cancel", "Invite".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Stat`, `StatusBadge`, `BackingTag` | shared (`components/common.tsx`) | Header, stats, status, tags |
| `Who`, `EffectiveAccess` | shared (`components/access-parts.tsx`) | Person cell, access explanation |
| Button, Input, Table, DropdownMenu, Sheet, Select, Dialog, Label | ui | Controls |
| `GroupChips` | local (`GroupChips`) | Group name chips for one principal |
| Removable list plus select and "Add" | inline (proposed `MembershipEditor`) | Groups in the sheet |
| Definition list | inline (proposed `KeyValueList`) | Identity facts |

### Interactions and states

- Search matches name and email.
- Disable or enable: toggles `disabled`, ends that person's sessions when disabling, writes an installation audit entry (`principal.disable` or `principal.enable`), toast "<name> is disabled" / "Their sessions were ended. Roles and grants are kept." or "<name> can sign in again". Disabled for the signed-in user in both the menu and the sheet. No confirmation dialog.
- Group add or remove in the sheet: immediate, audit entry `group.membership`, no toast.
- "Invite": enabled for an address-shaped email; derives a display name from the local part, adds a principal with `invited: true`, audit entry `principal.invite`, toast "Invitation prepared for <email>". The dialog has no group picker even though its text mentions giving groups.
- No empty-state row when the search matches nothing.

### Data

- `useAccess()`: `principals`, `groups`, `setPrincipals`, `setGroups`, `setSessions`, `log`, `groupsOf`.
- `Principal`: `{ id, kind: 'user'|'service', label, email?, subject?, disabled, lastSeen?, invited?, created }`. Six seeded users (one disabled) and two service accounts.
- `Group`: `{ id, label, members: principal ids }`.
- Constants: `ISSUER`, `ME`. Hard-coded: invite `created` date "2026-10-10".

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| People: list, disable and enable | AC-02 | api |  | Tag after the footnote |
| Email, last sign-in, and inviting someone before they sign in | AC-02b | new | #302 | Compact tag on "Last sign-in"; tag in the invite dialog title |
| Explain one person's access and where it comes from | AC-11 | new | #309 | "What they can do" in the sheet |

## Groups

- **Route:** `/admin/groups` (example: `/admin/groups`)
- **Screenshot:** ![Groups](../screenshots/admin-groups.png)
- **Source:** `prototype/src/pages/Admin.tsx` (`Groups`)
- **Screen IDs:** AC-03, AC-03b
- **Purpose:** Create groups, manage their members, see what a group grants, and delete a group.

### Structure

- Padded page (administration shell).
- `PageHeader`: title "Groups", tag `BackingTag AC-03`, description "Grant access to a group once and manage who is in it here. A person holds everything granted to any of their groups.", action "New group" (Plus).
- Master-detail grid at `lg` (260 px and `1fr`):
  - Left: bordered list of groups, one button per group (mono label, member count); the selected one has a muted background and a left inset bar. The first group is selected on load.
  - Right, for the selected group:
    - Flush `Section` "Members of <group>", description "`N` person/people. Changes take effect on their next request."; actions: `SubjectPicker` (principals only, `w-56`) and "Add". Table rows: `Who`, "Disabled" when the member is disabled, remove button. Empty row "Nobody is in this group yet."
    - `Section` "What this group grants", description "Everything a member receives by being in this group.": text lines such as "Role: editor in sales-analytics", "Data: `N` permissions on app / main", "Runs: stop any", "Catalog: `N` tables"; or "Nothing yet. Give the group a role in a project to make it useful."
    - Danger box "Delete this group" with `BackingTag AC-03b`, text "Members lose everything granted through it. Their own direct access is kept.", button "Delete group" (Trash icon).
- Dialog "New group": description "Name it after a team or a job, not a permission. You give it access in each project."; "Name" (mono, placeholder "data-science", help "Lowercase letters, digits and hyphens."); footer "Cancel", "Create group".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `ConfirmDelete`, `BackingTag` | shared (`components/common.tsx`) | Header, panels, delete |
| `Who`, `SubjectPicker` | shared (`components/access-parts.tsx`) | Members and picker |
| Button, Table, Dialog, Input, Label | ui | Controls |
| Selectable list beside a detail pane | inline (proposed `MasterDetail` with `SelectableList`) | Group list and detail |
| Danger box | inline (proposed `DangerZone`) | "Delete this group" |

### Interactions and states

- Selecting a group is local state; it is not reflected in the URL.
- Add and remove member: immediate, audit entry `group.membership`, no toast. The picker's `only="principal"` mode lists service accounts as well as people.
- "Create group": name must match `^[a-z][a-z0-9-]{1,39}$` and be unique; creates `gr_<name>`, audit `group.create`, selects it.
- "Delete group": `ConfirmDelete` (kind "group", consequence "`N` members lose the access granted through this group, in every project."); confirming removes the group, writes `group.delete` and selects another group. Role and grant bindings that reference the deleted group are left in place.

### Data

- `useAccess()`: `groups`, `setGroups`, `principals`, `roles`, `data`, `runs`, `catalog`, `log`, `name`.
- "What this group grants" is built in the component from those four policy arrays; the project name "sales-analytics" is a string literal there.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Groups: create, add and remove members | AC-03 | api |  | Page header tag |
| Delete or rename a group, and sync groups from the identity provider | AC-03b | new | #303 | Tag on "Delete this group"; rename and provider sync have no UI |

## Service accounts

- **Route:** `/admin/services` (example: `/admin/services`)
- **Screenshot:** ![Service accounts](../screenshots/admin-services.png)
- **Source:** `prototype/src/pages/Admin.tsx` (`ServiceAccounts`)
- **Screen IDs:** AC-04, AC-04b
- **Purpose:** Create identities for automation, issue short-lived tokens for them, and revoke or disable them.

### Structure

- Padded page (administration shell).
- `PageHeader`: title "Service accounts", tag `BackingTag AC-04`, description "Identities for automation: scheduled reports, deploy pipelines, anything that is not a person. A service account gets roles and grants like anyone else, and signs in with a short-lived token.", action "New service account" (Plus).
- Bordered table, 52 px rows (not clickable). Columns: "Service account" (`Who` plus the id in mono beneath), "Role in sales-analytics" (effective role, capitalised, or "None"), "Live tokens" ("`N`, next expires in `M` min" or "None"), "Created", "Status" (`StatusBadge` active or disabled), actions (`w-64`): outline "Issue token" (KeyRound) and a kebab menu with "Revoke all tokens" and "Disable" or "Enable".
- Dashed note "Long-lived keys" with `BackingTag AC-04b`.
- Dialog "New service account": description "It starts with no access. Give it a role and grants in each project it should work in."; "Name" (mono, placeholder "weekly-export"); footer "Cancel", "Create".
- Dialog "Issue a token for <name>", two steps in one dialog:
  1. Form: description "The token acts with this account’s roles and grants until it expires."; "What the token may do" with two checkboxes: "Identify itself" / "Always included." (checked, disabled) and "Use the project" / "Read, save and run within what the account has been granted."; "Expires after" `Select` (5, 15, 30, 60 minutes) with help "One hour is the longest a token can last."; footer "Cancel", "Issue token".
  2. Reveal: title "Copy the token now", description "This is the only time it is shown. It expires in `N` minutes."; `CopyField` labelled "Token for <name>"; footer "Done".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `StatusBadge`, `CopyField`, `BackingTag` | shared (`components/common.tsx`) | Header, status, token reveal, tags |
| `Who` | shared (`components/access-parts.tsx`) | Account cell |
| Button, Table, DropdownMenu, Dialog, Input, Label, Checkbox, Select | ui | Controls |
| Two-step issue then copy-once dialog | inline (proposed `CopyOnceSecretDialog`) | Token issue; same idea as the database "API keys" tab (DB-05) |
| Dashed "not available" note | inline (proposed `UnavailableNote`) | Long-lived keys |

### Interactions and states

- "Issue token" is disabled for a disabled account. Issuing adds a `Token` (scopes `['self']` or `['self', 'control']`), writes `service.issue`, and swaps the dialog to the reveal step. The token string is a fixed literal starting `sbs_`. Closing resets scope and lifetime.
- "Revoke all tokens": disabled with no live tokens; removes them, audit `service.revoke`, toast "Tokens for <name> revoked".
- "Disable" / "Enable": toggles the principal, drops its tokens when disabling, audit entry, no toast and no confirmation.
- "Create": name must match `^[a-z][a-z0-9-]{1,39}$` and not equal any principal label; creates `sv_<name with underscores>`, audit `service.create`. No inline validation message.
- Individual tokens are not listed; only the count and the soonest expiry.

### Data

- `useAccess()`: `principals` (kind `service`), `setPrincipals`, `tokens`, `setTokens`, `log`, `effective`.
- `Token`: `{ id, principal, scopes: string[], issued, expiresMin }` (one seeded token for `sv_nightly`).
- Hard-coded: the column header "Role in sales-analytics", the token literal, issue time "14:05", created date "2026-10-10".

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Service accounts: create, issue a token, revoke | AC-04 | api |  | Page header tag; tokens last 1 to 3,600 seconds |
| Long-lived keys with last-used time and rotation | AC-04b | new | #249 | Dashed note |

## Sign-in

- **Route:** `/admin/signin` (example: `/admin/signin`)
- **Screenshot:** ![Sign-in](../screenshots/admin-signin.png)
- **Source:** `prototype/src/pages/Admin.tsx` (`SignInSettings`)
- **Screen IDs:** AC-05, AC-05b
- **Purpose:** Review and edit the identity provider configuration, see who is signed in, and end one or all sessions.

### Structure

- Padded page (administration shell).
- `PageHeader`: title "Sign-in" (no tag), description "People sign in through your organisation’s identity provider. Supabricks never stores passwords."
- `Section` "Identity provider" (tag AC-05), description "OpenID Connect. If the provider cannot be reached, nobody can sign in and open sessions stop working.", action outline "Edit". Body: divided definition list (180 px label column): "Provider" ("corporate" plus `StatusBadge` healthy), "Issuer", "Client ID" ("platform"), "Client secret" ("Set. Never shown again."), "Token check" (introspection URL), "Redirect address", "First administrator" (`Who`).
- Flush `Section` "Signed-in sessions" (tag AC-05b), description "Who is signed in right now.", action outline destructive-text "Sign everyone out" (LogOut). Table columns: "Who", "Type" ("Browser" or "Service token"), "Started", "Expires", "From" (IP, mono), ghost "Sign out". Empty row "Nobody is signed in."
- Dialog "Edit identity provider": description "The issuer, client and redirect address must match the provider exactly. A wrong value locks everyone out until it is corrected on the server."; fields "Issuer", "Client ID", "Client secret" (password, placeholder "Leave empty to keep"); footer "Cancel", "Save".
- Dialog "Sign everyone out?": description "All `N` sessions end now, including yours and every service token. Running notebooks keep running; people sign in again to see them."; footer "Cancel", destructive "Sign everyone out".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `Section`, `StatusBadge`, `BackingTag` | shared (`components/common.tsx`) | Header, the two panels, provider health |
| `Who` | shared (`components/access-parts.tsx`) | Session owner, first administrator |
| Button, Table, Dialog, Input, Label | ui | Controls |
| Divided label and value rows | inline (proposed `KeyValueList`, divided variant) | Provider settings |
| Plain confirm dialog (no typed name) | inline (proposed `ConfirmDialog`) | "Sign everyone out?" |

### Interactions and states

- "Sign out" on a row: removes that session, audit `session.revoke`; disabled for the signed-in user's own session. No toast.
- "Sign everyone out": removes every session except the signed-in user's (although the dialog text says "including yours"), audit `session.rotate`, toast "Everyone was signed out".
- "Save" in the edit dialog: the inputs are uncontrolled (`defaultValue`); nothing is stored. It writes audit `provider.configure` and toasts "Identity provider saved".
- Provider values on the page (name, client id, redirect address, health) are literals in JSX.

### Data

- `useAccess()`: `sessions`, `setSessions`, `log`, `name`.
- `WebSession`: `{ id, principal, channel: 'Browser'|'Service token', started, expires, from }` (four seeded).
- Constants: `ISSUER`, `ME`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Identity provider settings, and sign everyone out | AC-05 | api |  | Tag on "Identity provider" |
| List signed-in sessions and end one | AC-05b | new | #304 | Tag on "Signed-in sessions" |
| Sign in through an identity provider (OpenID Connect) | AC-01 | live |  | The `/signin` page itself is outside this chapter |

## Audit log

- **Route:** `/admin/audit` (example: `/admin/audit`)
- **Screenshot:** ![Audit log](../screenshots/admin-audit.png)
- **Source:** `prototype/src/pages/Admin.tsx` (`AuditLog`), body in `prototype/src/components/access-parts.tsx` (`AuditTable`)
- **Screen IDs:** AC-10, AC-10b
- **Purpose:** Review installation-level events: sign-ins and changes to people, groups, service accounts and the identity provider.

### Structure

- Padded page (administration shell).
- `PageHeader`: title "Audit log", tag `BackingTag AC-10`, description "Sign-ins and changes to people, groups, service accounts and the identity provider. Each project keeps its own log of access changes and denied attempts."
- `AuditTable scope="installation"`: identical to "Access log" except there is no "Policy" column. Columns: "Entry", "When", "Who", "Action", "Target", "Outcome".

### Components

| Component | Kind | Used for |
|---|---|---|
| `PageHeader`, `BackingTag` | shared (`components/common.tsx`) | Header and tags |
| `AuditTable`, `Who` | shared (`components/access-parts.tsx`) | Whole body |
| Input, Select, Button, Table | ui | Filters and list |

### Interactions and states

- Same search, filters, "Export" toast and empty row as "Access log".
- Grows live from `log()` calls on the administration pages (`principal.*`, `group.*`, `service.*`, `session.*`, `provider.configure`).
- `provider.configure` matches none of the "Action type" options, so it is reachable only under "All actions".

### Data

- `useAccess().audit` filtered by `scope === 'installation'`. Six seeded entries: `service.issue`, `session.begin`, `group.membership`, `principal.disable`, `session.revoke`, `service.create`.

### Backend status

| Feature | ID | Status | Issues | Note |
|---|---|---|---|---|
| Audit log for the installation and for each project, with export | AC-10 | api |  | Page header tag |
| Audit log: time, search and filters | AC-10b | new | #308 | Tag in the filter row |

## Shared building blocks in this chapter

### `prototype/src/components/access-parts.tsx`

| Export | Props (as written) | Renders | Used by |
|---|---|---|---|
| `Who` | `{ subject: Subject or string; sub?: boolean; className?: string }` | 28 px mark plus label: people get initials in a circle, service accounts a Bot icon in a muted square, groups a Users icon in a bordered square. Second line (unless `sub === false`): email, "Service account", or "Group, `N` member(s)". Service and group labels are mono. Disabled principals are dimmed and struck through. Unknown ids render the raw id. | `Jobs.tsx`, `Access.tsx`, `Secrets.tsx`, `Admin.tsx`, `Usage.tsx`, and `EffectiveAccess` / `AuditTable` |
| `SubjectPicker` | `{ value: string; onChange: (key: string) => void; exclude?: string[]; only?: 'user' or 'service' or 'principal'; id?: string }` | Full-width `Select`, placeholder "Choose who", grouped "Groups", "People", "Service accounts". Values are subject keys (`group:<id>`, `principal:<id>`). Disabled principals are omitted. Any `only` value hides groups; `'user'` hides service accounts; `'service'` hides people; `'principal'` shows both. | `Jobs.tsx` (run-as, notify), `Access.tsx` (all four dialogs and the check sheet), `Secrets.tsx`, `Admin.tsx` (group members) |
| `EffectiveAccess` | `{ id: string }` (principal id) | Definition list: "Role in sales-analytics" (label plus "assigned directly" or "through group <name>", or "No role. This person cannot open the project."), "Data" (one line per database and branch with capability labels), "Runs" (grant label, optional "as <who>", source), "Catalog tables" (`sales_analytics.app.<table>` list). "None" for empty parts. | `Access.tsx` (Roles sheet), `Admin.tsx` (People sheet) |
| `AuditTable` | `{ scope: 'installation' or 'project' }` | Filter row, export button, entry table and footnote, as described under "Access log". Owns its own search and filter state. | `Access.tsx` (`ProjectAudit`), `Admin.tsx` (`AuditLog`) |

### `prototype/src/lib/access.tsx`

- Types: `Principal`, `Group`, `Subject`, `Role`, `RoleBinding`, `Capability`, `DataGrant`, `RunKind`, `RunGrant`, `CatalogGrant`, `Token`, `WebSession`, `AuditEvent` (shapes given in the page sections above).
- Constants: `ME` (`'pr_maya'`), `PROJECT` (`'sales-analytics'`), `ISSUER`, `ROLE_INFO` (`Record<Role, { label, summary, can: string[] }>`), `CAPS`, `RUN_INFO`.
- Helpers: `sameSubject(a, b)`, `subjectKey(s)` (`"<kind>:<id>"`), `parseSubject(key)`, `initials(label)`.
- `AccessProvider` (wraps the whole app in `App.tsx`) and `useAccess()`, which returns:

| Field | Type or behaviour |
|---|---|
| `principals`, `groups`, `tokens`, `sessions`, `audit` | Installation state arrays |
| `roles`, `data`, `runs`, `catalog`, `policy` | Project policy arrays and the policy revision number (starts at 42) |
| `setPrincipals`, `setGroups`, `setTokens`, `setSessions` | Functional setters (`fn: prev => next`) |
| `change(action, target, fn)` | Project policy change: merges `fn(policyState)` into the policy, increments `policy`, and prepends a project audit entry (actor `ME`, `at: 'Just now'`) |
| `log(action, target)` | Installation change: prepends an installation audit entry only |
| `name(subjectOrId)` | Display label of a principal or group, falling back to the id |
| `principal(id)` | Principal lookup |
| `groupsOf(principalId)` | Groups containing the principal |
| `effective(principalId)` | `{ role, roleVia, data: { db, branch, caps }[], runs: { grant, via }[], tables: string[] }`: highest role across direct and group bindings, capabilities merged per branch, run grants with their source, union of catalog tables |

- Consumers: `Access.tsx`, `Admin.tsx`, `Secrets.tsx`, `Jobs.tsx` (`effective`, `name`), `Alerts.tsx` (`groups`), `access-parts.tsx`; `Settings.tsx` and `Usage.tsx` import only `PROJECT`.

### `prototype/src/lib/alerts.tsx`

- Types: `Severity`, `Area`, `Rule`, `AlertState`, `AlertEvent`, `Alert`, `Destination`, `Delivery`.
- `AlertsProvider` (wraps the app inside `AccessProvider`) and `useAlerts()`, which returns `{ rules, alerts, destinations, deliveries, setRules, setAlerts, setDestinations, setDeliveries, unseen }`. Setters take `fn: prev => next`. `unseen` is the open, unmuted alerts.
- The seed arrays (`RULES`, `ALERTS`, `DESTINATIONS`, `DELIVERIES`) are module-private.
- Consumers: `Alerts.tsx` (all three pages and `AlertBell`) and `App.tsx` (`unseen` for the sidebar badge).

### `prototype/src/lib/jobs.ts`

- Types `JobTask`, `JobTrigger`, `Job`, `RunState`, `JobRun`; seeds `JOBS`, `JOB_RUNS` (loaded into the store as `jobs`, `jobRuns`); `DAYS`, `REVISIONS`; `fmtDur(seconds)`, `describeTrigger(trigger, pipelineName?)`, `nextRuns(trigger)` (up to three start times from the fixed "now").
- Consumers: `Jobs.tsx`, `store.tsx`.

## Reuse notes for this chapter

| Pattern | Proposed component | Where it occurs (file:line) | Props it would need |
|---|---|---|---|
| Bordered list table with muted header row and padded edge cells; `BOX` and `HEAD` class constants copied per file | `DataTable` (or `TableCard`) | `Jobs.tsx:25-26`, `Alerts.tsx:22-23`, `Access.tsx:22-23`, `Admin.tsx:19-20`, `Secrets.tsx:73-75`, `access-parts.tsx:101-103`; also `Import.tsx:17-18`, `Usage.tsx:15` | `columns`, `rows`, `rowKey`, `onRowClick?`, `rowHeight`, `empty` (message), `scrollX?` |
| Search input with icon, filter selects and result count above a table | `FilterBar` plus `SearchInput` | `Jobs.tsx:211-214`, `Jobs.tsx:263-267`, `Alerts.tsx:92-96`, `Admin.tsx:61-63`, `access-parts.tsx:94-100`; search markup also in `Sync.tsx:38`, `Branches.tsx:222`, `Notebooks.tsx:45`, `Home.tsx:186` | `search?: { value, onChange, placeholder }`, `filters: { label, value, options, onChange }[]`, `count?: string`, `trailing?` |
| Clickable list row opening a right-hand detail sheet with identical `SheetContent` classes | `DetailSheet` (list-with-detail layout) | `Jobs.tsx:72-158` (RunSheet), `Alerts.tsx:136-162`, `Secrets.tsx:117-165`, `Admin.tsx:91-129`, `Access.tsx:104-112`; also `Analytics.tsx:98`, `Branches.tsx:292`, `Project.tsx:126`, `Catalog.tsx:404` | `open`, `onClose`, `title`, `description?`, `width: 'md' or 'lg' or 'xl'`, `children`, `footer?` |
| Primary ghost action plus kebab menu in the last table cell, with `stopPropagation` | `RowActions` | `Jobs.tsx:229-242`, `Alerts.tsx:108-127`, `Alerts.tsx:260-268`, `Secrets.tsx:84-93`, `Admin.tsx:74-83`, `Admin.tsx:249-260` | `primary?: { label, icon, onClick, disabled? }`, `items: { label, onClick, destructive?, disabled? }[]`, `ariaLabel` |
| Four-up stat strip grid | `StatStrip` | `Jobs.tsx:205-210`, `Jobs.tsx:457-462`, `Alerts.tsx:86-91`, `Secrets.tsx:66-71`, `Admin.tsx:55-60` | `stats: StatProps[]` (wraps the shared `Stat`) |
| Label and value definition list | `KeyValueList` | `Jobs.tsx:91-98`, `Jobs.tsx:441-445` (inline variant), `Alerts.tsx:143-150`, `Admin.tsx:100-105`, `Admin.tsx:323-331` (divided variant), `access-parts.tsx:60-79` | `items: { label, value }[]`, `variant: 'grid' or 'divided' or 'inline'` |
| Vertical dot-and-line list of steps or events | `Timeline` | `Jobs.tsx:100-110` (run stages with done, failed and active states), `Alerts.tsx:153-155` (events with time) | `items: { label, time?, state?: 'done' or 'active' or 'failed' or 'pending' }[]` |
| Bordered radio card (title plus sub-line, selected style) | `RadioCardGroup` | `Jobs.tsx:317-320`, `Jobs.tsx:327-331`, `Access.tsx:95-97`, `Alerts.tsx:295-297`; also `DatabaseBackups.tsx:194` | `value`, `onChange`, `options: { value, title, description?, icon? }[]`, `columns` |
| Subject by permission checkbox grid | `PermissionMatrix` | `Access.tsx:142-158` (nine capabilities, grouped headers, immediate apply), `Access.tsx:259-271` (tables, draft with dirty cells) | `subjects`, `columns: { id, label, help?, group? }[]`, `isChecked(subject, col)`, `onToggle(subject, col, on)`, `isDirty?(subject, col)`, `onRemove?(subject)` |
| Collect changes, show a sticky pending bar, review a grant and revoke plan, then apply | `PendingChangesBar` plus `PlanReviewDialog` | `Access.tsx:245-248` (diff logic), `Access.tsx:274-279` (bar), `Access.tsx:286-297` (dialog) | Bar: `count`, `onDiscard`, `onReview`. Dialog: `open`, `title`, `description`, `lines: { verb, tone, object, subject }[]`, `onApply`, `applyLabel` |
| Dialog that picks a subject (and optionally a level) before granting | `GrantDialog` | `Access.tsx:88-102`, `Access.tsx:169-175`, `Access.tsx:218-231`, `Access.tsx:298-304` | `open`, `title`, `description`, `exclude`, `only?`, `extraFields?`, `submitLabel`, `onSubmit(subject, extra)` |
| Inline "pick a subject, then Add" row | `AddSubjectRow` (principal picker row) | `Jobs.tsx:385`, `Secrets.tsx:140-144`, `Admin.tsx:115-118`, `Admin.tsx:183` | `exclude`, `only?`, `level?: { value, options, onChange }`, `onAdd(subject, level?)` |
| List of subjects with optional level select and remove button | `GrantList` (or `SubjectList`) | `Secrets.tsx:130-139`, `Admin.tsx:109-114`, `Admin.tsx:186-193`, `Access.tsx:202-209`, `Jobs.tsx:384` (chip form) | `items: { subject, level? }[]`, `levels?`, `onLevelChange?`, `onRemove`, `empty` |
| Subject "as" subject (on-behalf-of) pair | `ActorAs` | `access-parts.tsx:109`, `Secrets.tsx:156`, `access-parts.tsx:73` | `actor`, `as?` |
| Audit or event table with numbered entries and outcome column | `EventTable` (generalise `AuditTable`) | `access-parts.tsx:85-123`; similar log tables at `Alerts.tsx:277-282` (deliveries), `Secrets.tsx:155-157` (reads) | `rows`, `columns`, `filters`, `onExport?`, `footnote?` |
| Issue a credential, then show it once with copy | `CopyOnceSecretDialog` | `Admin.tsx:280-308`; the database API keys dialog at `DatabaseDetail.tsx:248` uses the same wording | `open`, `form` (step 1 content), `onIssue(): string`, `revealTitle`, `revealDescription`, `label`, `onDone` |
| Write-only value: masked display with replace, and a masked entry dialog | `WriteOnlyValue` plus `SecretValueDialog` | `Secrets.tsx:123-126`, `Secrets.tsx:167-181`; "Client secret" row at `Admin.tsx:327` and input at `Admin.tsx:356` | `isSet`, `meta` (who and when), `onReplace`; dialog: `mode`, `name?`, `onSave(value)` |
| Trigger choice with schedule sub-fields (interval, hourly, daily, weekdays, cron) and next-run preview | `TriggerEditor` (containing `ScheduleEditor`) | `Jobs.tsx:325-349`, preview at `Jobs.tsx:393`; helpers `describeTrigger` and `nextRuns` in `lib/jobs.ts:48-69` | `value: JobTrigger`, `onChange`, `pipelines`, `disablePipeline?(p)`, `timezoneLabel` |
| Editable list of name and value pairs | `KeyValueEditor` | `Jobs.tsx:351-364` | `pairs: [string, string][]`, `onChange`, `namePlaceholder`, `valuePlaceholder`, `help?`, `empty` |
| Pass or fail checklist with a fix link per failing line | `AccessChecklist` | `Jobs.tsx:288-292` (logic), `Jobs.tsx:378` (markup), warning at `Jobs.tsx:395` | `checks: { ok, text, fixTo, fixLabel }[]` |
| Sticky summary card beside a long form, holding the submit button | `FormSummaryAside` | `Jobs.tsx:390-397`; a sticky aside also exists at `Welcome.tsx:77` | `title`, `children`, `submitLabel`, `disabled`, `onSubmit` |
| Detail page header: title, status, meta line, actions, not using `PageHeader` | `ResourceHeader` | `Jobs.tsx:437-451`; comparable hand-written headers at `SyncDetail.tsx:217`, `DatabaseDetail.tsx:310` | `title`, `mono?`, `status?`, `description?`, `meta: { label, value }[]`, `actions` |
| Line tabs bound to a URL segment | `RouteTabs` | `Jobs.tsx:452-455`; identical `TabsList` classes at `DatabaseDetail.tsx:325`, `SyncDetail.tsx:252`, `Catalog.tsx:69`, `Catalog.tsx:393`, `Project.tsx:368` | `tabs: { value, label }[]`, `value`, `basePath` |
| Run state as a row of small bars, and as a duration bar strip | `RunHistoryDots`, `RunDurationBars` | `Jobs.tsx:50-58`, `Jobs.tsx:463-469`; colour map `BAR` at `Jobs.tsx:27` | `runs: { id, state, started, seconds }[]`, `max?` |
| Severity word with shape | `SeverityBadge` (promote `Sev` next to `StatusBadge`) | `Alerts.tsx:28-30`, used at `Alerts.tsx:59`, `103`, `140` | `severity: 'critical' or 'warning'`, `muted?` |
| Dashed "not available yet" note with a backing tag | `UnavailableNote` | `Access.tsx:163-166`, `Access.tsx:281-284`, `Admin.tsx:267-270`, `Alerts.tsx:207-210`, `Secrets.tsx:113`; also `Usage.tsx:203`, `DatabaseBackups.tsx:185`, `Import.tsx:78` | `title`, `backingId?`, `children` |
| Destructive action row at the bottom of a settings view | `DangerZone` | `Jobs.tsx:474-477`, `Admin.tsx:200-203` | `title`, `description`, `actionLabel`, `onAction`, `backingId?` |
| Warning-toned banner with icon, text and one action | `Callout` | `Secrets.tsx:59-64`; inline warning boxes at `Jobs.tsx:395` | `tone`, `title`, `description`, `action?` |
| Confirmation without a typed name | `ConfirmDialog` | `Admin.tsx:361-366`; several destructive actions have no confirmation at all (`Alerts.tsx:265`, `Admin.tsx:80`, `Admin.tsx:256`) | `open`, `title`, `description`, `confirmLabel`, `destructive?`, `onConfirm` |
| Slug or identifier field with regex validation and inline error | `NameField` | `Jobs.tsx:285` and `303`, `Secrets.tsx:44` and `173`, `Admin.tsx:166` and `212`, `Admin.tsx:229` and `275` | `value`, `onChange`, `pattern`, `taken: string[]`, `messages`, `transform?` |
| Small outlined marker chips ("you", "default", group names) | `Chip` | `Access.tsx:72`, `Access.tsx:138`, `Admin.tsx:23-27`, `Admin.tsx:70` | `children`, `mono?` |
| Selectable list beside a detail pane | `MasterDetail` | `Admin.tsx:172-206` | `items: { id, label, meta }[]`, `selected`, `onSelect`, `children` |
| Two- or three-button segmented filter | `SegmentedControl` | `Alerts.tsx:93` | `value`, `onChange`, `options` |
| Dropdown of checkbox items with a joined summary label | `MultiSelectMenu` | `Alerts.tsx:192-199` | `values`, `options`, `onChange`, `emptyLabel`, `footerLink?` |
| Policy revision chip with explanatory tooltip | `RevisionBadge` | `Access.tsx:26-34`, used at `Access.tsx:51`, `131`, `193`, `253` | `label`, `revision`, `help` |
| Simulated long-running action (queued, running, done via timers) | `useSimulatedRun` in the prototype; a real operation or polling hook in the product | `Jobs.tsx:35-48` | `start(entity)`, `stop(run)`; status stream |
