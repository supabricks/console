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

### Wave 2 as built

Built on 2026-12-11 as pull requests 39 to 46 of `supabricks/console`, stacked
on 38 and open at the time of writing. Every component of the table above is
in `src/components`, with catalogue stories in both themes under "Patterns",
behaviour tests, and a pass through the content security policy of both
profiles. `tests/stories/patterns.spec.ts` checks in Chrome what depends on
layout, and that no pattern makes a page 390 pixels wide scroll sideways.

Changes to a contract or to behaviour, against this plan and the prototype:

| Component | Change | Why |
| --- | --- | --- |
| `PageHeader` | `identifier` in place of `mono` and `tag`. A heading is a title, an identifier in the monospace face, or both ("checkout / preview-eu") | `mono` could not say the title with a monospace part that the pipeline page has. `tag` carried only the backing tag, which is not carried over; `status` takes any node |
| `PageHeader`, `DetailSheet` | A fact whose value is `null` or `undefined` is left out | A page lists every fact it might have |
| `Section` | A region named by its title. May be narrower than its content | A wide table scrolls inside the box |
| `SectionStack` | New: the sections of a page, one under another | A bare `grid gap-7` let one wide table widen every section; found by a proving page |
| `StatStrip` | A list of terms and values. Its columns follow its own width, not the window's | Read as pairs; two wide beside an open panel |
| `Stat` | A value too wide for its column breaks, and the sparkline moves under it | It ran into the next stat |
| `Sparkline` | Draws nothing for fewer than two points | The prototype's divided by zero |
| `RouteTabs` | Links in a named navigation landmark, the current one `aria-current="page"`. Not a tab list | Each tab is an address: new window, bookmark, Back |
| `RouteTabs` | Knows nothing of the router: takes `value` and `href(id)`. `resolveRouteTab(tabs, segment)` returns `{ id, redirect }` | The route does the redirect of an unknown segment; hash routes need only plain links |
| `RouteTabs` | A row that does not fit scrolls sideways and keeps the current tab in view | The page must not scroll |
| `Callout` | The tone is said in words to a screen reader. Not announced unless given `role="alert"`. One action: `action`, or `link` whose target is the whole callout | Colour and icon alone; most callouts are there when the page loads |
| `Empty` | Takes an icon and one action besides the compact size | The first thing to do in an empty list |
| Page states | Each stands in for the page and its title is the `h1`. `PageError` is an alert and takes the server's message as `detail`. `Unavailable` has no default title | Nobody should take "not offered here" for a fault |
| `DetailSheet` | The body scrolls and the title and footer stay. The body is focusable while it scrolls. Focus returns to the row that opened it | The close button left the view; focus was lost |
| `useLastPresent` | New: the value, or the last one there was | A sheet went blank as it closed |
| `MasterDetail` | Rows are links (`href`) or buttons (`onValueChange`); the chosen one has `aria-current`. Sizes by its own width | The choice may be part of the address; it was shown by colour alone |
| `DangerZone` | `DangerAction` renders its own button: red for `destructive`, outlined for `caution`, described by the action's text | Five pages drew it five ways |
| `SettingRow` | Passes the ids of its label and description to its control. The hint is under the label | Each control carried an `aria-label` that repeated the label in other words |
| `FormSummaryAside` | A named landmark. `FormWithSummary` is the layout beside it. Sticks below `--page-sticky-top`, which the shell sets | The prototype assumed the height of the top bar |
| `WizardFrame` | Props as in the contract below, except the footer: a `WizardFooter` slot in place of `primary` and `onCancel` | The import's last step has two buttons after a failure, and a red one while it runs |
| `WizardFrame` | Focus moves to the new step's body, named "Step 2 of 4: Columns". Steps that cannot be gone to are text, not disabled buttons | Nothing was said or focused when the step changed |
| `WorkbenchLayout` | Panes resized by `ResizeHandle`, written here without a library. Sizes are the page's state in pixels. Fills its parent. Stacks where there is no room | The usual library sets the pointer through a `<style>` element, which the policy refuses |
| `ResizeHandle` | New: a separator with a value, dragged or moved with the arrow keys, Home and End | Resizing must work from the keyboard |
| `Badge` (wave 1) | The destructive variant's tint in the dark theme is 15 percent, not 20 | 4.28 to 1 on a sheet or popover |

The proving pages are stories under "Proving pages", in
`src/components/proving`: the project's settings, and the frame of a database's
page with an empty tab and the four states it can be in instead. They are
assembled from the patterns on sample values. The fixture transport, the
router and the shell come in phases 3 and 4, so these pages prove that the
patterns compose into a page, in both themes and at 390 pixels, and no more
than that. `DetailSheet`, `MasterDetail`, `FormSummaryAside`, `WizardFrame`
and `WorkbenchLayout` are on neither page; their stories are their only use
so far, so their contracts are not frozen.

What later waves need to know:

- **Stack sections with `SectionStack`.** Any grid that stacks things which
  may hold a table needs a column of `minmax(0, 1fr)`.
- **Size a layout by its own width**, with a container query, not by the
  window's. Every pattern that changes shape does so, which is why they hold
  beside an open sidebar and in a sheet.
- **A new story under "Patterns" or "Proving pages" is measured at 390
  pixels** without a change to the test.
- **A scrolling region with nothing focusable in it fails the accessibility
  check.** Make it focusable while it overflows, with
  `src/ui/use-overflows.ts`, as `DetailSheet` does.
- **The destructive `Button` has the same 20 percent tint in the dark theme
  that the `Badge` had.** A dialog has the popover's background, so by the
  same arithmetic its text is 4.28 to 1 there, under the minimum. No story
  puts one in a dialog yet, so this is worked out, not measured.
  `ConfirmDelete` in wave 4 will meet it; change the tint then.
- **A banner `Callout` needs `className="mb-5"`** from the page, and a page
  state is rendered in place of the header and the body.
- **`RouteTabs` and `MasterDetail` take plain `href`s.** When the router
  arrives, check that a click on a hash link goes through it, and wire
  `resolveRouteTab`'s `redirect` in the route (step 4.4).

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

### Wave 3 as built

Built on 2026-12-11 as pull requests 47 to 55 of `supabricks/console`, stacked
on 46 and open at the time of writing. Every component of the table above is
in `src/components`, with catalogue stories in both themes under "Patterns",
behaviour tests, and a pass through the content security policy of both
profiles. What depends on layout or on a real browser is checked in Chrome by
`tests/stories/data.spec.ts`, `editor.spec.ts`, `charts.spec.ts` and
`copy.spec.ts`.

Changes to a contract or to behaviour, against this plan and the prototype:

| Component | Change | Why |
| --- | --- | --- |
| `DataGrid` | Props as in the contract below, with `label` (required), `empty` and `className` added | A grid needs a name, and something to show without rows |
| `DataGrid` | A grid to the keyboard: one cell in the Tab order, arrows, Home, End and the page keys between cells. Control C copies; Enter or F2 edits | A cell could not be reached without a mouse |
| `DataGrid` | The empty string and NULL can both be entered ("Set NULL"). Leaving a cell as it was reports nothing | An emptied field became NULL; an untouched cell was marked changed |
| `DataGrid` | No virtualisation. Measured at the 1,000-row cap with 12 columns: about 50 ms more to show, 0.4 ms for an arrow key | The plan asked for the measurement first. A result over the cap needs paging |
| `DataGrid` | Numeric columns are recognised by the whole type name, in PostgreSQL's and Spark's spellings | "int" anywhere matched `interval` and `point` |
| `Checkbox` (wave 1) | Added to `src/ui` | Row selection needed it |
| `CodeEditor` | Props as in the contract below, with `lineNumbers`, `placeholder` and `className` added | |
| `CodeEditor` | CodeMirror 6 through one more build-time patch, which makes it use a constructable stylesheet in a document. It is a new dependency (16 packages): JupyterLab, which brought it, went with the old console | Its `<style>` element is refused by both profiles. The route of proof 0.6 |
| `CodeEditor` | Control Enter runs the selection or the whole; Control full stop cancels. Tab indents, and Escape then Tab leaves | The plan named the bindings and not the cancel key. An editor that only indents traps the keyboard |
| `CodeEditor`, `CodeView` | Token colours are the text colours, as plain classes | Three chart colours are under the contrast minimum as text; no rule is made at run time |
| `CodeEditor` | Completions are the page's names, with their kind in words, before the language's own. Over `maxBytes` it says by how much and does not run | Bytes of UTF-8 are what the server's limit counts |
| `DataTable` | Props as in the contract below, with `selectedRowId` and `className` added | The row whose details are open beside the table |
| `DataTable` | Does not sort, filter or page: it shows the order given and asks for another | A list paged by the server and one in memory use it the same way |
| `DataTable` | With `onRowClick` the first cell is a button. A click on a row's own controls, on an item of its menu, or at the end of selecting text does not open the row | A `<tr>` with a click handler; each cell stopped clicks by hand |
| `ListToolbar` | Its count is a status | A screen reader hears the new count |
| `Pager` | A place and two directions, no page numbers; the total may be approximate or absent | A list read with a cursor has no page count |
| `KeyValueList` | A description list. In the grid layout the pairs share one column of labels, and the rows keep together at the top of a taller place | Every value starts in one place; found by a proving page |
| `RowList` | `leadWidth` gives what leads the rows one width. A row with `href` is one link | Each page fixed that width itself |
| `Timeline` | The state is said in words, and the step in progress is the current one. One size of step mark, and a dot for events | It was said by colour alone |
| `Meter` | The `meter` role with its measure in words. Past its mark: the danger colour, a warning sign and the mark's meaning | It had no role; only the colour changed |
| `StackedBar` | Its name says every part. Parts are separated by a 2-pixel gap | Nothing is behind the pointer alone |
| `MetricChart` | Recharts, without a patch. Round marks on an axis that starts at nothing; a readout of every series by pointer or arrow keys; a table for a screen reader. One or two series | The library's marks were "55, 110, 165" and long ones were cut off |
| `MetricChart` | Measures its axis again when the page's fonts finish loading | The axis was as wide as its marks in the fallback font when the font came late; one CI run caught it |
| `StatusBadge` | The status words are one typed map of 24; another state takes a `tone` and its own words. Three marks: dot, ring, pulsing dot | A misspelt status was shown in grey |
| `SeverityBadge` | A square where a status has a dot | The two are not taken for each other without colour |
| `CopyButton` | The tick shows after the copy and only if it worked. `label` says what it copies | The tick and a toast showed at once, whatever happened |
| `CopyField`, `CodeBlock`, `SnippetTabs` | A covered secret is not in the page, and the cover is one length. `CodeBlock` wraps and takes a `language`. Snippets share one shown state | The secret was in the tooltip; the block scrolled where the keyboard could not reach |
| `Tree` | Data: `nodes`, with `expanded` and `selected` kept by the page. The page loads a branch's children when it is opened. `filter` is the search and the page keeps the field | The tree's schemas and sample tables were written into it |
| `Tree` | The tree keyboard pattern with one row in the Tab order; each row says its level, place and whether it is open | Every row was a Tab stop and there were no arrow keys |
| `FlowDiagram` | An ordered list of `FlowNode` and `FlowEdge`. One line where its own place is wide enough, top to bottom where not. A stopped edge has a broken line and says "Stopped" | Three diagrams of `div`s; one scrolled sideways; stopped differed by colour alone |

The proving pages are stories under "Proving pages", in
`src/components/proving`: a list of databases with the table's four states,
one pipeline's page running and blocked, and a SQL workbench with a tree, an
editor and a grid. As in wave 2 they are on sample values, without the fixture
transport, the router or the shell. `SlotMeter`, `SnippetTabs`, `DetailSheet`,
`MasterDetail`, `FormSummaryAside` and `WizardFrame` are on none of the
proving pages of either wave.

What later waves need to know:

- **The chart palette is safe for two series.** `--oltp` and `--olap` are
  told apart in both themes, with and without colour vision. In the dark
  theme `--chart-3` and `--chart-4` are nearly the same under deuteranopia,
  and `--chart-3` is close to `--chart-1`. A chart of three or more series
  needs those tokens changed first. This is a decision to make, not made.
- **A meter in a table cell** writes its measure itself and gives `Meter`
  `hideLabel`, which hides both label and measure. If lists with meters
  become common, give `Meter` a way to keep the measure.
- **`SlotMeter` is for a handful of slots**; a hundred of anything is a
  `Meter`.
- **`CodeEditor` and `DataGrid` in a pane take `min-h-0 flex-1`**; a `Tree`
  has no height of its own, so its pane scrolls.
- **Neither Recharts nor CodeMirror is in the shipped bundle yet**, since no
  page uses them. Measure the bundle when the first page does, and load both
  with the page that needs them.
- **`licenses/index.json` now holds one record** (`decimal.js-light`, whose
  licence file has a spelling release assembly does not look for), in the
  form the console's own licence check requires. `licenses/vendored/` is
  still not copied by release assembly, as wave 1 recorded.
- **`Tree` renders every open row.** Rows are rendered again only when they
  change. A tree of several thousand open rows has not been measured.
- **The home page's project map** is several flow diagrams with a figure of
  its own for a database with more than one pipeline. That belongs to the
  page, on top of `FlowDiagram`.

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

### Wave 4 as built

Built on 2026-12-11 as pull requests 56 to 63 of `supabricks/console`, stacked
on `main` and open at the time of writing. Every component of the table above
is in `src/components`, with catalogue stories in both themes under
"Patterns", behaviour tests, and a pass through the content security policy
of both profiles. What depends on layout or on a real browser is checked in
Chrome by `tests/stories/forms.spec.ts` and `dialogs.spec.ts`.

Changes to a contract or to behaviour, against this plan and the prototype:

| Component | Change | Why |
| --- | --- | --- |
| `FormField` | Its child is a function given the props to spread on the control. A control made of several takes `group`. A field is needed unless it says "Optional" | No page writes an `id` or an `aria-describedby`; about 30 hand-made stacks did, or did not |
| `FormField` | The error has a sign and "Error:" for a screen reader, and the hint stays beside it | An error was red text in place of the hint, which was often the rule that was broken |
| `InlineSaveField` | A form of its own: Enter saves. The page says whether the value is `dirty` | It cannot stand inside another form; a setting saved with others is a `FormField` |
| `NameField`, `NameRule`, `nameProblem` | The rule is a pattern and its words, given by the page. What is wrong is said once the field is left, or when the page's button is pressed | Eight fields with four patterns; in most a broken rule only greyed the button and nothing said why. The rules themselves are phase 3 |
| `RadioCards`, `RadioCard` | A radio group. The radio stays visible; `children` show inside the chosen card; an option that cannot be chosen says why | The chosen card was told by its border alone |
| `ToggleCard` | Its title is the switch's label. `pending` and `note` beside `disabled` | The switch was named by an `aria-label` that said nothing of the description beside it |
| `SegmentedControl` | A radio group that always has one chosen. Arrows move without choosing | The toggle groups could be left with nothing chosen, which each page guarded against by hand |
| `KeyValueEditor` | Rows carry an id. A name used twice is an error on both rows. Focus follows adding and removing | Rows were keyed by their place in the list, and every input and remove button had the same name |
| `MultiSelectMenu` | The button keeps its width and says the choice whole in its name. The menu stays open while boxes are ticked | The button was named by the chosen names alone, so with none chosen it was called "Console only" |
| `FileDropzone`, `FileRules` | One button named by all it shows. It checks ending, size, emptiness and number, and says why it refuses | A file of the wrong kind was passed on without a word. A name shorter than the visible words fails the accessibility check |
| `ConfirmDialog` | Does not close itself: `pending` and `error`. A destructive one is an alert dialog that starts on Cancel and ignores a click outside. Gives focus back. No close button in the corner | The confirmations closed as they acted, so a failure had nowhere to be said; a click outside one closed it |
| `ConfirmDialog` | `size` ("sm", "md", "lg") and `guarded`. Never taller than the window: its body scrolls, and is a keyboard stop only when nothing in it can take focus. Focus goes to the first field marked wrong after its button is pressed | Found by the proving pages |
| `FormDialog` | New: a short form in a dialog, made from `ConfirmDialog`. A click outside does nothing once `dirty` | The plan had no dialog for a form; the provision page would have written its own |
| `ConfirmDelete`, `TypedConfirmField`, `confirmsName` | Spaces around the typed name pass and its case does not. What was typed is forgotten when the dialog closes | |
| `ReviewDialog`, `ChangeReview`, `ConsequenceList` | A `Change` is a value before and after, or a thing added or removed with its verb. "now" and "will be" for a screen reader. A long list scrolls inside itself | Each page wrote its own review; the arrow between two values said nothing to a screen reader |
| `PendingChangesBar` | Always in the page, taking no room at nothing, so the first change is heard. `floating` or `docked`. At the page's end it sits under the last line | A bar rendered only while there was a change announced nothing; one that keeps its gap by an offset covers the page's last line |
| `CopyOnceSecretDialog` | One dialog of two steps. At the second, Escape and a click outside do nothing and Done warns once if nothing was copied. The secret is shown whole | The token was in a one-line field that cut it short, and Escape, a click outside or Done closed it whether or not it had been copied |
| `WriteOnlyValue`, `SecretValueDialog` | Dots that are not the value's length. What is typed is covered until asked for, on one line or many, and forgotten on close | |
| `notify` | `success`, `error`, `note`, and `started`, `finished`, `failed` keyed by a `Resource` of kind and name. A failure stays until dismissed | Over a hundred `toast` calls; operation toasts keyed by ids of each page's choosing, one of them the word "resize" |
| `Button` (wave 1) | The destructive variant is a lighter tint, the same in both themes | On a dialog's footer its text measured 4.23 to 1 in the dark theme, and the accessibility check cannot see through a dialog's overlay |
| `IconButton` (wave 1) | `type="button"` unless told otherwise | "Show value" in a dialog's form sent the form |
| `WizardFrame` (wave 2) | Its body is one column that cannot be widened, with 20 pixels between a step's parts | A step written as a bare grid let a table widen the page; found by a proving page |

The proving pages are stories under "Proving pages", in
`src/components/proving`: a list of databases with the dialog that makes one,
and the import of a file in four steps. As before they are on sample values,
without the fixture transport, the router or the shell. `KeyValueEditor`,
`MultiSelectMenu`, `ToggleCard`, `InlineSaveField`, `PendingChangesBar` and
the dialogs for deleting, reviewing and secrets are on neither.

What later waves need to know:

- **A page's dialog is a `ConfirmDialog`, a `ConfirmDelete`, a
  `ReviewDialog`, a `FormDialog` or one of the two secret dialogs.** None
  closes itself: the page passes `pending` while the action runs, `error` if
  it fails, and closes the dialog when it is done. `useOperation` in phase 3
  should give a page those three things.
- **Pages call `notify`, not `toast`.** `useOperation` raises `started`,
  `finished` and `failed` from an operation's status, with the resource it
  acts on. A toast is never the only place a thing is said.
- **The name rules are not in the library.** Each feature gives `NameField`
  and `nameProblem` its `NameRule`; the validators of
  [Hooks and helpers](#hooks-and-helpers) are where they are written once.
- **Contrast inside a dialog is not checked by the accessibility check**,
  which cannot see through the overlay and reports nothing. A colour used
  on a dialog for the first time needs a measurement like the one in
  `dialogs.spec.ts`.
- **A button in a form sends it unless it says `type="button"`.**
  `IconButton` now does by default; `Button` does not.
- **After a click outside an alert dialog, focus rests on the page's body
  until the next Tab**, which returns it to the dialog. That is the
  library's behaviour and is left.
- **The table of columns to edit on the import page is not a pattern.** It
  is the table primitive with a field in each cell. If the table editor or
  the grants page wants the same, make it one then.
- **A drop made by the testing library carries no files in Chrome.** A
  story that drops a file dispatches a real `DragEvent`.
- **Compare a branch's Linux screenshots with those of the branch below
  it**, pixel by pixel, when it changes a component that earlier stories
  use. That comparison found two faults in the last pull request of this
  wave that every test had passed: a gap under a plain confirmation's
  buttons, and a tall form that opened with focus on its scrolling region.
- **Where focus starts in a dialog is the first thing in it that can take
  focus.** Anything given a `tabIndex` above the fields or the buttons
  takes it from them.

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

As built in wave 2. A heading is a title, an identifier, or both.

```tsx
type PageHeaderProps = {
  title?: ReactNode
  identifier?: ReactNode      // a name somebody typed, in the monospace face:
                              // alone it is the heading, with a title it
                              // follows it after a slash
  status?: ReactNode          // usually <StatusBadge />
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

As built in wave 2. The footer is a slot, because a step can need more than
one button.

```tsx
type WizardFrameProps = {
  steps: { id: string; label: string }[]
  current: string
  canVisit?: (id: string) => boolean       // default: the steps before the current one
  onStepChange: (id: string) => void
  footer?: ReactNode                       // <WizardFooter>; none when finished
  children: ReactNode                      // the current step body
}

type WizardFooterProps = {
  onBack?: () => void                      // or onCancel, on the first step
  onCancel?: () => void
  locked?: boolean                         // no going back while work runs
  children: ReactNode                      // "Continue", or the last step's buttons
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
