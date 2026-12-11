# Component library

[Redesign home](README.md) · [Visual design](visual-design.md) ·
[Backend integration](backend-integration.md) · [Implementation plan](implementation-plan.md)

The prototype has 66 route-addressable views built from 31 stock primitives, 12
shared components and a large amount of repeated inline markup. Each
[page chapter](README.md#page-chapters) ends with reuse notes that list the
repetition with `file:line` references. This document merges those notes into
one library: what to lift from the prototype, what to generalise, and what must
be built new because the prototype only imitates it.

It replaces the proposed primitive APIs in
[component-architecture.md](../component-architecture.md). The layering and
extensibility rules of that document still hold and are restated below.

## What the prototype gives us

| Kind | Count | Where | State |
| --- | --- | --- | --- |
| Primitives | 31 | `prototype/src/components/ui/` | Stock shadcn/ui (`radix-nova` style) on Radix. Lift as they are |
| Shared components | 12 in `common.tsx`, plus 8 more files | `prototype/src/components/` | Real components, but several import synthetic data directly |
| Components defined in page files | about 90 functions in 29 files | `prototype/src/pages/*.tsx` | Some are imported page-to-page (`SizePicker`, `TableStructure`, `freshness()`) |
| Repeated inline patterns | about 90 named in the reuse notes, about 45 after merging duplicates | Across pages | No component yet |

Three things in the prototype look like components but are imitations. They are
build items, not lifts:

| Imitation | What the prototype does | What the product needs |
| --- | --- | --- |
| Code editor | A transparent `<textarea>` over a regex-highlighted `<pre>` (`sql.tsx`, `notebook-parts.tsx`) | CodeMirror 6, which the console already ships through JupyterLab |
| Data grid | A plain `<table>` rendering every row; paging changes only the labels | A typed grid over real result sets with sticky header, sort, copy, NULL handling and measured virtualisation |
| Notebook editor | Hand-built cells, a small Markdown renderer and canned outputs | The existing embedded JupyterLab notebook (`src/notebooks/editor.ts`), restyled to the new tokens |

## Layers

```text
src/
  ui/            Primitives. Vendored shadcn/ui components and the token stylesheet.
                 No product vocabulary, no data fetching.
  components/    Patterns. Page furniture, data display, forms, dialogs, workbench kit.
                 Built only from ui/. No product vocabulary, no data fetching.
  features/
    <domain>/    Domain components, hooks and pages for one section
                 (database, sql, sync, analytics, notebooks, catalog, project,
                 access, admin, ...). May use ui/, components/ and api/.
  api/           Typed client, commands, operation polling, capability model.
  app/           Shell, routes, providers.
  lib/           Formatters, validators, clock, deep-link helpers.
```

Rules:

1. Dependencies point downwards only: `features` -> `components` -> `ui`.
   `ui` and `components` never import `api`, a feature, or sample data.
2. Patterns take values, slots and callbacks. Server state, permissions,
   idempotency keys, operation IDs and error text belong to features.
3. State that matters outside the component is controlled (open, selection,
   sort, page, tab). A component never holds a second copy of server state.
4. A feature component that a second feature needs moves down to `components/`
   (if it has no product vocabulary) or to `features/shared/` (if it has).
   Pages never import from other pages.
5. Every component has an entry in the component catalogue with its variants
   and states in both themes, and behaviour tests. See the
   [definition of done](implementation-plan.md#definition-of-done-for-a-component).

"Action" in the tables below is one of:

- **Lift**: copy from the prototype with imports adjusted.
- **Generalise**: the prototype has it, but tied to sample data, duplicated with
  differences, or missing states. Extract one component with a real contract.
- **Build**: nothing usable exists.

"Wave" is the build step in the
[implementation plan](implementation-plan.md#phase-2-component-library).

## Wave 1: primitives and tokens

| Component | Action | Notes |
| --- | --- | --- |
| Token stylesheet (`index.css`) | Lift | Colours, fonts, radius, `.tabular`, `lane-draw`. Replaces `src/ui/tokens.css` |
| Fonts: Hanken Grotesk Variable, JetBrains Mono Variable | Lift | Add OFL notices and provenance to the licence inventory |
| `alert`, `badge`, `breadcrumb`, `button`, `card`, `checkbox`, `collapsible`, `command`, `dialog`, `dropdown-menu`, `input`, `input-group`, `label`, `popover`, `progress`, `radio-group`, `scroll-area`, `select`, `separator`, `sheet`, `sidebar`, `skeleton`, `slider`, `sonner`, `switch`, `table`, `tabs`, `textarea`, `toggle`, `toggle-group`, `tooltip` | Lift | 31 files. `breadcrumb`, `card`, `collapsible` and `scroll-area` are never imported and `skeleton` is used only inside `sidebar`; keep `skeleton` for loading states and drop what stays unused |
| `IconButton` | Generalise | Ghost icon button with a required accessible name and a tooltip. The prototype's `Tool` in `NotebookEditor.tsx:30` plus every bare `size="icon-sm"` button |
| `Chip` | Generalise | Small outlined or filled marker ("default", "you", "latest"). `Branches.tsx:246`, `Access.tsx:72`, `Admin.tsx:23`, `Analytics.tsx:73` |
| `CountBadge` | Generalise | Count pill on a nav item and on the alert bell. `App.tsx:241`, `Alerts.tsx:51` |

### Wave 1 as built

Built on 2026-12-11 as pull requests 31 to 38 of `supabricks/console`, stacked
on 30 and open at the time of writing. All 31 primitives and the three
generalised components are in `src/ui`, each with catalogue stories in both
themes, behaviour tests, and a pass through the content security policy of
both profiles. The four primitives that nothing imports yet (`breadcrumb`,
`card`, `collapsible`, `scroll-area`) are lifted too; drop the ones still
unused when phase 5 ends.

Changes to a contract or to behaviour, against the prototype:

| Component | Change | Why |
| --- | --- | --- |
| `Slider` | `aria-label` goes on the thumb; `thumbLabels` names the thumbs of a range | The thumb has the role `slider`, and was unnamed |
| `InputGroup` | An addon is not a group of its own | Only the group has the role |
| `Progress` | Passes `value` to Radix | It was announced as indeterminate |
| `Table`, `ScrollArea` | Focusable, and `ScrollArea` named, while the content overflows | The arrow keys can then scroll it |
| `Breadcrumb` | The current page is text with `aria-current="page"` | It was a disabled link |
| `Tabs`, `ToggleGroup` | Pass `orientation` to Radix | The arrow keys follow a vertical one |
| `Tabs` | Inactive tab in the secondary text colour in both themes | 4.45 to 1 on the filled list in the light theme |
| `Popover` | `PopoverContent` needs an `aria-label` | It is a dialog and needs a name |
| `Command` | `Command` takes a `label`, which names the field. The field names the highlighted option from the start and as a search narrows | `cmdk` says so only after an arrow key |
| `CommandDialog` | Hidden title and description are inside the dialog; focus returns to what opened it | They were read while it was closed; focus was left on the body |
| `CommandSeparator` | Decoration without a role | A listbox may not contain a separator |
| `Toaster` | Theme from the console's theme store, not `next-themes`; toasts in the console's typeface. `toast()` is imported from `src/ui/toast.ts` | No second theme mechanism; `sonner` sets a system font |
| `SidebarProvider` | Writes no cookie. A caller keeps the state with `open` and `onOpenChange` | The console keeps no state in the browser |
| `SidebarTrigger` | Says whether the sidebar is expanded | `aria-expanded` |
| `SidebarMenuButton` | Its tooltip exists only while the sidebar is collapsed to icons | A hidden one took the first Escape in the narrow sidebar |
| `Sidebar`, narrow | 18rem wide, and returns focus to what opened it | Its own constant; the sheet's width won before |
| `SidebarMenuSkeleton` | Takes a `width` | A story is the same picture each time |
| `IconButton` | New. `label` is required: the accessible name and the tooltip, and not also the description | Replaces `Tool` and about 40 bare icon buttons |
| `Chip` | New. Variants `outline`, `filled` and `name` | Replaces the four hand-written markers |
| `CountBadge` | New. `count`, `max` (99) and an optional `label` read in place of the number. Dark number in the dark theme | White on the dark theme's red is 2.8 to 1 |

What later waves need to know:

- **A library that adds a `<style>` element at run time is refused by both
  profiles.** Four cases are handled at build time: scroll lock
  (`react-style-singleton`), Radix Select, Radix Scroll Area and `sonner`.
  `npm run test:stories` opens every story under each profile's policy, so
  run a new library's stories through it before anything else.
- **A dialog or a sheet opened by state, not by its trigger, loses focus to
  the body when it closes.** Give its content the handlers of
  `src/ui/use-return-focus.ts`. `DetailSheet` and `ConfirmDialog` will need
  it.
- **`IconButton` and the sidebar's tooltips need one `TooltipProvider`**, which
  the shell renders.
- **Reference screenshots are kept for Linux only.** The first CI run of a new
  story fails at the catalogue step and uploads the pictures; they are
  committed after a look.
- **Before a release ships these components**, the platform's assembly has to
  copy `licenses/vendored/` from the console: the primitives' source is copied
  from shadcn/ui and its notice is there, not in a package.

## Wave 2: page furniture

| Component | Action | Prototype source | Used by |
| --- | --- | --- | --- |
| `PageHeader` | Generalise | `common.tsx:43`. Add `status`, `meta` (label and value facts) and a monospace title part. Today five detail pages hand-build this header instead (`DatabaseDetail.tsx:307`, `SyncDetail.tsx:214`, `Jobs.tsx:437`, `Home.tsx:67`, `Project.tsx:349`) | Every padded page |
| `Section` | Lift | `common.tsx:164` | Every padded page |
| `Stat`, `StatStrip`, `Sparkline` | Generalise | `common.tsx:136-161`. `StatStrip` is the four-up grid wrapper, written by hand in 13 files with inconsistent gaps. `Stat` gains an optional link | Overview, Usage, database tabs, pipeline detail, Jobs, Alerts, Secrets, People |
| `RouteTabs` | Generalise | Line tabs bound to a URL segment: `DatabaseDetail.tsx:324`, `SyncDetail.tsx:251`, `Jobs.tsx:452`, `Catalog.tsx:392`, `Project.tsx:367`. One tab list per page, shared with the shell and the command palette. An unknown segment redirects to the first tab | Database detail, pipeline detail, job detail, Catalog, Definition |
| `Callout` | Generalise | Tone-coloured box with icon, text and one action. Variants: banner (full width under the header), inline, flush strip, dashed note. `Home.tsx:90`, `SyncDetail.tsx:243`, `Import.tsx:164`, `Secrets.tsx:59`, `TableEditor.tsx:114`, `Usage.tsx:203` | About 20 pages |
| `Empty` | Generalise | `common.tsx:229`. Add a compact size for use inside a section. The prototype defines it and then uses a bare muted sentence instead on most lists | Every list |
| `DetailSheet` | Generalise | Right-hand sheet with title, facts and sections, opened from a row. The same `SheetContent` classes in 9 files | Runs, Alerts, Secrets, People, Roles, Branches, Definition, Versions |
| `MasterDetail` | Generalise | Selectable list beside a detail pane. `Admin.tsx:172` | Groups |
| `DangerZone` | Generalise | Red-bordered rows: title, sentence, destructive button. `Settings.tsx:65`, `DatabaseAdmin.tsx:142`, `SyncDetail.tsx:176`, `Jobs.tsx:474`, `Admin.tsx:200` | Every settings page and tab |
| `SettingRow` | Generalise | Divided rows with a fixed label column. `Settings.tsx:17` | Project settings, Server |
| `FormSummaryAside` | Generalise | Sticky summary card beside a long form, holding the submit button. `Jobs.tsx:390`, `Welcome.tsx:77` | New job, First run |
| `WizardFrame` (`Stepper`, `WizardFooter`) | Generalise | Numbered steps with back-navigation, one body, Cancel or Back and Continue or Submit. Near-identical markup in `Import.tsx:143` and `SyncCreate.tsx:59`; a two-step dialog form in `Catalog.tsx:205` | New import, New pipeline, Publish |
| `WorkbenchLayout`, `PaneHeader` | Generalise | Full-bleed split: fixed side pane, main pane, optional bottom pane. `TableEditor.tsx:219`, `SqlEditor.tsx:149`, `ObjectExplorer.tsx:29`, `NotebookEditor.tsx`. Add resizable panes | Table editor, SQL editor, Object explorer, Notebook editor |
| Page states: `PageLoading`, `PageError`, `NotFound`, `Unavailable` | Build | The prototype has no loading, error, not-found or not-permitted state anywhere. Unknown routes render an empty main area | Every page |

## Wave 3: data display

| Component | Action | Prototype source | Used by |
| --- | --- | --- | --- |
| `DataTable` | Generalise | Bordered table with tinted header, padded edge cells, optional row click, empty row and footer. The `BOX` and `HEAD` class constants are copied into 7 files and the header tint is applied inconsistently. Contract below | About 35 list and detail views |
| `ListToolbar`, `SearchInput` | Generalise | Search input with a leading icon (11 copies), optional filter selects, a count, a right slot. `Databases.tsx:140`, `Jobs.tsx:211`, `access-parts.tsx:94` | Every list |
| `RowActions` | Generalise | One primary ghost action plus a "more" menu in the last cell, with click isolation from the row. 12 copies | Every list |
| `KeyValueList` | Generalise | Label and value pairs in three layouts: grid, inline, bordered rows. About 20 copies | Sheets, headers, review steps |
| `RowList` | Generalise | Divided rows of "when and what" or "title and sub-line", optionally links. `Home.tsx:121`, `DatabaseDetail.tsx:82`, `Branches.tsx:317`, `Notebooks.tsx:165` | Overview, activity and history blocks |
| `Timeline` | Generalise | Vertical dot-and-line list with done, active, failed and pending marks, optional sub-line, bar and error. `Import.tsx:237`, `Jobs.tsx:100`, `Alerts.tsx:153`, `Project.tsx:233`, `Welcome.tsx:44` | Import load, run detail, alert detail, apply steps, first run |
| `Meter` | Generalise | Thin bar with optional label and a threshold mark. Hand-built from two divs in 6 places; `ui/progress` is used in only one file. Covers `Budget` (`sync-parts.tsx:91`) | Usage, Compute, Observability, sync budgets, plan view, import |
| `StackedBar` | Generalise | Multi-part bar with tooltips. Local `Bar` in `Usage.tsx:34` | Usage, Admin usage |
| `SlotMeter` | Generalise | Capacity as discrete slots. `Analytics.tsx:175` | Sessions, context bars |
| `MetricChart` | Lift | `charts.tsx:26`. Area or line time series with title, headline value, legend, tooltip and optional target line | Observability, pipeline detail, Usage |
| `StatusBadge` | Generalise | `common.tsx:68`. Add a text-only variant (replaces local colour maps in `Project.tsx:19`, `BackendStatus.tsx:10`) and take the status vocabulary from one typed map | Everywhere |
| `SeverityBadge` | Generalise | Severity word with a shape. Local `Sev` in `Alerts.tsx:28` | Alerts |
| `CopyButton`, `CopyField`, `CodeBlock` | Lift | `common.tsx:84-134` | Connect, API keys, tokens, settings |
| `SnippetTabs` | Generalise | Language tabs over `CodeBlock` with one shared secret mask. `DatabaseDetail.tsx:106` | Connect, agent connection |
| `DataGrid` | Build | Contract below. Replaces `data-grid.tsx` | Table editor, SQL results, sample data, notebook data panel |
| `CodeEditor` | Build | CodeMirror 6 with SQL and Python modes, the token theme, run and cancel key bindings, read-only mode. Replaces `SqlInput` and `CodeInput` | SQL editor, snippets with highlighting, saved query preview |
| `CodeView` | Generalise | Read-only highlighted code. `SqlCode` in `sql.tsx:48`; re-implemented in `Project.tsx:141` | DDL, definitions, plan steps |
| `Tree` | Generalise | The `Node` row of `object-tree.tsx:28` as a data-driven tree with lazy children, search, counts and trailing slots. The native `<details>` lists in `SqlEditor.tsx:166`, `Analytics.tsx:116` and `NotebookEditor.tsx:272` become the same component | Object explorer, table list, analytical table lists, catalog |
| `Pager` | Generalise | "Rows a to b of about n" with previous and next. `TableEditor.tsx:156` | Table editor, long lists |
| `FlowDiagram` | Generalise | Left-to-right nodes and edges toned by engine. `SyncDetail.tsx:23`, `Catalog.tsx:26`, the project map in `Home.tsx:27` | Pipeline overview, lineage, project overview |

## Wave 4: forms, dialogs and feedback

| Component | Action | Prototype source | Used by |
| --- | --- | --- | --- |
| `FormField` | Generalise | Label, control, hint or error, optional tag. `Field` in `sync-parts.tsx:46`; hand-rolled `grid gap-1.5` stacks in about 30 places. Wires `id`, `aria-describedby` and `aria-invalid` | Every form |
| `InlineSaveField` | Generalise | Field and a Save button on one baseline, disabled until changed. `DatabaseOps.tsx:59`, `DatabaseAdmin.tsx:128`, `Settings.tsx:39` | Settings pages and tabs |
| `NameField` | Generalise | Identifier input with pattern validation and "already exists" error. 8 copies with 4 different patterns | Create and rename dialogs |
| `RadioCard` | Generalise | Bordered radio option with title, description, optional icon, pill and content revealed when selected. 9 copies. `SizePicker` and `ModeCards` are built on it | Provision, branch point, sync mode, job task and trigger, roles, publish |
| `ToggleCard` | Generalise | Card with title, meta, description and a switch. `DatabaseAdmin.tsx:100` | Extensions, alert rules |
| `SegmentedControl` | Generalise | Single-select toggle group as a view switch or filter. `Project.tsx:88`, `Alerts.tsx:93`, `DatabaseOps.tsx:157` | Definition, Alerts, Observability, Backend status |
| `KeyValueEditor` | Generalise | Editable list of name and value pairs. `Jobs.tsx:351` | Job parameters |
| `MultiSelectMenu` | Generalise | Dropdown of checkbox items with a joined summary. `Alerts.tsx:192` | Alert rule recipients |
| `FileDropzone` | Generalise | Dashed drop target with a file input, drag state and size check. `Import.tsx:157` | Import, package upload, notebook upload |
| `ConfirmDialog` | Generalise | Title, description, optional consequence list and body, Cancel and one action. `DatabaseDetail.tsx:175`, `DatabaseOps.tsx:104`, `Admin.tsx:361` | Every confirmation |
| `ConfirmDelete` | Lift | `common.tsx:203`. Typed-name confirmation; its input becomes `TypedConfirmField`, re-implemented today in `DatabaseBackups.tsx:214` | Every delete |
| `ReviewDialog`, `ChangeReview`, `ConsequenceList` | Generalise | Review before apply: before and after values, consequences, confirm. `DatabaseOps.tsx:110`, `SyncDetail.tsx:261`, `Catalog.tsx:344`, `Access.tsx:286` | Scale, resync, bind, grants plan |
| `PendingChangesBar` | Generalise | Sticky summary of unsaved changes with apply and discard. `TableEditor.tsx:146`, `Access.tsx:274` | Table editor, Catalog grants |
| `CopyOnceSecretDialog` | Generalise | Create a credential, then show it once with copy. `Admin.tsx:280`, `DatabaseDetail.tsx:242` | Service tokens, API keys |
| `WriteOnlyValue`, `SecretValueDialog` | Generalise | Masked value with replace. `Secrets.tsx:123`, `Admin.tsx:327` | Secrets, identity provider |
| Toast helpers | Generalise | Sonner. One helper for success, error and operation progress keyed by resource | Everywhere |

## Wave 5: domain components

Built with the first page that needs them, in the feature that owns them.

| Component | Feature | Action | Prototype source | Used by |
| --- | --- | --- | --- | --- |
| `AppSidebar`, `ProjectSwitcher`, `TopBar`, `Breadcrumbs`, `CommandPalette`, `UserMenu`, `ThemeToggle` | `app` | Generalise | One 350-line `Shell` function in `App.tsx:120-468`. Navigation becomes one typed route table that drives the sidebar, breadcrumbs and palette | Shell |
| `DatabaseSwitcher`, `BranchSwitcher` | `database` | Generalise | Written three times: `App.tsx:253`, `App.tsx:327`, `App.tsx:344`, plus `BranchSelect` in `common.tsx:182` | Shell, editors, dialogs |
| `EngineDot` | `shared` | Generalise | The petrol or ochre square, about 30 inline copies | Everywhere two engines appear |
| `SyncRoute` | `sync` | Lift | `Route` in `sync-parts.tsx:107` (renamed: it is not a router) | Pipelines, jobs, catalog |
| `VersionRef` | `analytics` | Generalise | "Version n" with latest and pin markers. `Analytics.tsx:71`, `Sync.tsx:80`, `Notebooks.tsx:57` | Sync, Analytics, Notebooks, Catalog |
| `Freshness` | `sync` | Generalise | `freshness()` lives in `pages/Sync.tsx:15` and is imported by four files | Sync, Overview, Catalog, context bars |
| `ContextBar` | `shared` | Generalise | Engine, source, version held, session and "newer version" prompt. `SqlEditor.tsx:263`, `NotebookEditor.tsx:246` | Spark SQL, notebooks |
| `SizePicker` | `database` | Generalise | `Databases.tsx:18`, imported by `DatabaseOps.tsx` | Provision, Compute |
| `ConnectionDetails` | `database` | Generalise | URI, psql, JDBC, `.env` and driver snippets from one credential. The URI template and a password literal are repeated in three files | Connect, branch detail, first run |
| `BranchTree`, `BranchLanes` | `database` | Generalise | `branch-graph.tsx`. Rows and SVG are aligned by pixel constants in two places with different values | Branches, database overview |
| `ObjectTree` | `database` | Generalise | `object-tree.tsx`, on top of `Tree`. Remove the direct import of sample tables and the hard-coded schema list | SQL editor, Table editor, Object explorer |
| `TableStructure`, `ColumnSpecTable` | `database` | Generalise | `TableEditor.tsx:26-72,167-209`, `Import.tsx:205` | Table editor, Object explorer, Import |
| `EngineTargetBar`, `DocumentTabs`, `ResultsPanel`, `PlanTree`, `SavedQueryList`, `QueryHistoryList` | `sql` | Generalise | `SqlEditor.tsx:184-334` | SQL editor, both engines |
| `ModeCards`, `ModeSettings`, `SyncFlow` | `sync` | Lift | `sync-parts.tsx`, `SyncDetail.tsx:23` | New pipeline, pipeline settings and overview |
| `TableSchemaList`, `TypeMappingTable` | `analytics` | Generalise | Table to columns to Delta types, hand-rolled six ways | Versions, pipeline tables, notebook data panel, catalog |
| `NotebookFrame`, `KernelBar` | `notebooks` | Build | Adapter around the existing JupyterLab widget and its kernel lifecycle. The prototype's cells are a visual reference only | Notebook editor |
| `EnvironmentPackages` | `notebooks` | Generalise | `Notebooks.tsx` (`Environment`) | Python environment |
| `LineageFlow`, `PublishWizard` | `catalog` | Generalise | `Catalog.tsx:26-38,205-254` | Catalog |
| `DependencyGraph`, `PlanSteps` | `project` | Generalise | `Project.tsx:35-72,233` | Definition |
| `Who`, `SubjectPicker`, `EffectiveAccess` | `access` | Generalise | `access-parts.tsx`. Remove the direct import of sample databases | Access, Admin, Jobs, Secrets, Alerts |
| `PermissionMatrix` | `access` | Generalise | Subject by capability grid with immediate and draft modes. `Access.tsx:142`, `Access.tsx:259`; a role by privilege form in `DatabaseAdmin.tsx:49` | Data permissions, Catalog grants, database roles |
| `GrantDialog`, `GrantList`, `AddSubjectRow` | `access` | Generalise | `Access.tsx:88`, `Secrets.tsx:130`, `Admin.tsx:109` | Access pages, Groups, Secrets, Jobs |
| `EventTable` | `access` | Generalise | `AuditTable` in `access-parts.tsx:85`, plus the delivery log and secret-read log | Audit log, Access log, Alerts, Secrets |
| `TriggerEditor`, `RunHistoryDots`, `RunDurationBars`, `AccessChecklist` | `jobs` | Generalise | `Jobs.tsx:50,288,325,463` | Jobs |
| `RestoreTimeline` | `database` | Generalise | `DatabaseBackups.tsx:89` | Backups |

## Hooks and helpers

| Name | Action | Purpose |
| --- | --- | --- |
| `useOperation` | Build | Submit a long-running command with an idempotency key, poll its status, raise progress and result toasts, and recover a lost reply. Replaces the prototype's timer-based fakes (`useSimulatedTask`, `useSimulatedRun`, about 25 inline timers). See [backend integration](backend-integration.md#long-running-operations) |
| `useCapability`, `useProfile` | Build | Whether a feature is available in this installation and profile. Replaces `BackingTag` |
| `usePreference` | Build | Theme and per-person preferences. The prototype writes `localStorage` in three places; the existing qualification suite requires web storage to stay empty, so storage is a [decision](implementation-plan.md#decisions-needed) |
| Route helpers | Build | Typed links between tools that carry the selected object. The prototype's cross-tool links drop it (`TableEditor.tsx:246`, `ObjectExplorer.tsx:47`) |
| Formatters | Generalise | `fmtBytes`, `fmtMb`, durations, relative and absolute time from one clock. The prototype hard-codes three different "now" values |
| Validators | Generalise | Name patterns for project, database, branch, job, secret, group, service account. Duplicated today (`Home.tsx:174`, `Settings.tsx:41`) |

## Contracts for the components that carry the most weight

These are the shapes to build to. They follow the prototype's usage, widened
only where a real backend requires it.

### PageHeader

```tsx
type PageHeaderProps = {
  title: ReactNode
  mono?: boolean              // identifier titles such as a job or table name
  status?: ReactNode          // usually <StatusBadge />
  tag?: ReactNode
  description?: ReactNode
  meta?: { label: string; value: ReactNode }[]   // fact strip under the title
  actions?: ReactNode
}
```

### DataTable

```tsx
type Column<T> = {
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  align?: 'start' | 'end'
  width?: string
  sortable?: boolean
}
type DataTableProps<T> = {
  caption: string                       // accessible name
  rows: readonly T[]
  columns: readonly Column<T>[]
  getRowId: (row: T) => string
  state?: { kind: 'ready' } | { kind: 'loading' } | { kind: 'error'; message: string; onRetry?: () => void }
  empty: ReactNode                      // shown for zero rows
  filteredEmpty?: ReactNode             // shown when a filter hides every row
  onRowClick?: (row: T) => void         // opens a sheet or navigates
  sort?: { columnId: string; direction: 'asc' | 'desc' } | null
  onSortChange?: (sort: DataTableProps<T>['sort']) => void
  toolbar?: ReactNode                   // usually <ListToolbar />
  footer?: ReactNode                    // usually <Pager /> or a note
  flush?: boolean                       // inside a Section
}
```

It is for lists of resources. It is not the result grid: sorting and paging are
controlled so that a server-paged list and a small local list use the same
component, and it never assumes all rows are loaded.

### DataGrid

```tsx
type GridColumn = { name: string; type: string; pk?: boolean; fk?: string }
type DataGridProps = {
  columns: readonly GridColumn[]
  rows: readonly (readonly (string | null)[])[]   // exact strings as returned
  rowKey?: (row: readonly (string | null)[], index: number) => string
  truncated?: { shown: number; limit: 'rows' | 'bytes' }
  sort?: { column: string; direction: 'asc' | 'desc' } | null
  onSortChange?: (sort: DataGridProps['sort']) => void
  selection?: ReadonlySet<string>
  onSelectionChange?: (ids: ReadonlySet<string>) => void
  edit?: {                                       // absent means read-only
    dirty: ReadonlySet<string>                   // `${rowId}:${column}`
    deleted: ReadonlySet<string>
    onEdit: (rowId: string, column: string, value: string | null) => void
  }
}
```

Kept from the prototype: sticky header with name, type, key and reference
marks; `NULL` as a chip and the empty string as "(empty string)"; right-aligned
tabular numerics; double-click to copy or edit; dirty and deleted row marks.
Changed: values are the server's exact strings (the platform returns
`(string | null)[][]`), an empty edit and SQL `NULL` are distinguishable, a
blur without a change does not mark a cell dirty, truncation is stated, and
rendering is measured against the 1,000-row result cap before virtualisation
is added.

### CodeEditor

```tsx
type CodeEditorProps = {
  value: string
  onChange: (value: string) => void
  language: 'sql' | 'python' | 'text'
  dialect?: 'postgres' | 'spark'
  readOnly?: boolean
  onRun?: (selection: string | null) => void     // Ctrl or Cmd Enter
  onCancel?: () => void
  completions?: (context: { word: string }) => { label: string; type: string }[]
  maxBytes?: number                              // 32 KiB for a statement today
  ariaLabel: string
}
```

CodeMirror 6 is already a dependency through JupyterLab, and the notebook
adapter already passes it the page's style nonce. The SQL editor uses the same
instance configuration so both editors look alike.

### WizardFrame

```tsx
type WizardFrameProps = {
  steps: { id: string; label: string }[]
  current: string
  canVisit: (id: string) => boolean        // back-navigation and validation
  onStepChange: (id: string) => void
  onCancel: () => void
  primary: { label: string; onClick: () => void; disabled?: boolean; busy?: boolean }
  children: ReactNode                      // the current step body
}
```

### useOperation

```tsx
const op = useOperation({
  submit: (key: string) => api.sync.resync(target, key),  // returns a handle
  status: (id: string) => api.sync.run(id),
  find: (key: string) => api.sync.findByKey(key),         // lost-reply recovery
  done: (s) => s.state === 'succeeded' || s.state === 'failed' || s.state === 'cancelled',
  describe: (s) => ({ title: 'Full resync', stage: s.stage }),
})
// op.start(), op.cancel(), op.state: 'idle' | 'submitting' | 'running' | 'succeeded' | 'failed' | 'cancelled' | 'unknown'
```

## What the library settles

The prototype is inconsistent in ways that are invisible in a walkthrough and
would become bugs. The library fixes each once.

| Inconsistency in the prototype | Rule in the library |
| --- | --- |
| Table header tint on some tables and not others; `BOX` and `HEAD` copied per file | One `DataTable` |
| `Empty` exists but most lists show nothing, or a bare sentence, when empty | `DataTable` requires `empty`; a filtered-empty state is separate |
| No loading or error state on any page | Page states and `DataTable` `state` are required |
| Database and branch delete ask for the typed name; revoking a key, deleting a backup, dropping an extension, removing a destination and disabling sign-in act at once | Every destructive or irreversible action goes through `ConfirmDialog` or `ConfirmDelete`; the rule is in the page checklist |
| Detail tabs keep state in the tab body, so it resets on every tab switch; an unknown tab segment renders an empty page | `RouteTabs` redirects unknown segments; tab state lives in the query cache or the URL |
| Unknown routes render an empty main area | `NotFound` |
| Three names for one page (sidebar "Definition", title "Project", breadcrumb "Definition > Resources") | One route table supplies the sidebar label, title and breadcrumb |
| Cross-tool links drop the selected table or object | Typed route helpers carry it |
| Tab lists duplicated between the page and the shell | Exported once per page, consumed by `RouteTabs`, the sidebar and the palette |
| Hard-coded dates with three different "now" values; relative times as strings | One clock and one formatter; the API supplies timestamps |
| Name validation patterns differ between create and rename | Validators in `lib/` |
| The keyboard hint always reads "Ctrl K" | Platform-aware shortcut label |
| Theme is applied only inside the shell, so sign-in is always light | Theme is applied before first paint for every route |

## Deliberately not carried over

| Prototype element | Why |
| --- | --- |
| `BackingTag`, Backend status page, "Show backend tags" | Review aids. Availability is decided by capabilities at run time |
| `StoreProvider`, `AccessProvider`, `AlertsProvider` and `lib/data.ts`, `jobs.ts`, `notebooks.ts`, `project.ts`, `access.tsx`, `alerts.tsx` | Synthetic data. They become the fixture set for component catalogue stories and mocked page tests |
| `highlight()` and `highlightPy()` regex highlighters | Replaced by CodeMirror |
| The hand-built notebook cells, Markdown renderer and canned outputs | Replaced by the embedded JupyterLab notebook |
| `@tanstack/react-table` dependency | Declared by the prototype and never imported |
