# Implementation plan

[Redesign home](README.md) · [Visual design](visual-design.md) · [Components](components.md) ·
[Backend integration](backend-integration.md)

The goal is a console that looks like the prototype and works against the
platform. This plan gets there in steps that each leave the repository
releasable.

The shape of the plan:

1. **Prove the risky parts first.** The platform serves the console under a
   strict content security policy and strict asset rules, and the prototype's
   libraries have never run under them. Phase 0 tests that before anything is
   built on it.
2. **Build the component library before the pages.** The prototype repeats
   about 90 patterns inline. Building 66 views from it page by page would copy
   that repetition. The library in [components.md](components.md) is built in
   five waves, each proven on real pages.
3. **Build one API layer.** Pages call typed functions; one place knows about
   the three API surfaces, idempotency, fencing and polling.
4. **Build pages in the order the backend can serve them.** Of the 54 pages
   and tabs in the [feature map](backend-integration.md#feature-map), 32 are
   ready today, 14 can ship with parts left out, and 8 wait for the platform.
5. **Replace the current console in two cutovers**, local profile first and
   governed second, so the release gates in the platform keep passing
   throughout.

Sizes below are relative: **S** is one pull request, **M** is two to four, **L**
is five or more.

## Decisions needed

Each has a recommendation, and the plan below assumes it. D1, D2, D3 and D6
change the plan if decided otherwise; the others change details.

| | Decision | Options | Recommendation |
| --- | --- | --- | --- |
| D1 | How the new console replaces the old one | (a) New app beside the old one in the same repository, chosen by a build flag, cut over when a profile is complete. (b) Replace page by page inside the current app. (c) A long-lived branch | **(a)**. (b) ships two design systems mixed together and breaks the markup-coupled tests on every page. (c) drifts from `main` and merges all at once |
| D2 | One console or two profiles | The prototype draws one console with both identity and every tool. The platform has a local profile (tools, no identity) and a governed profile (identity, fewer tools, and work the prototype does not draw: saved sources, admitted executions, archive import and export) | One shell and one page set; each page declares its profiles; hidden where it cannot work. Local profile first. A short design pass for the governed-only work before phase 6. Treat full parity between profiles as platform work, not console work |
| D3 | Which API new pages use | (a) `/api/v1` wherever a route exists, the workspace endpoint for the rest. (b) Stay on the workspace endpoint and migrate later | **(a)**. It is where the platform is going, it serves a dozen pages the workspace endpoint cannot, and migrating later means writing and qualifying those pages twice |
| D4 | Front-end stack | The prototype's: Tailwind 4, shadcn/ui on Radix, lucide, Recharts, sonner, cmdk, react-router with hash routes | Adopt it, subject to phase 0. Where a library cannot meet the governed policy, replace that piece or get a style nonce added to the governed page |
| D5 | Server state | TanStack Query, or hand-written hooks as today | TanStack Query. One new dependency replaces about 20 hand-written pollers |
| D6 | Theme and other preferences | (a) Nothing stored: theme follows the system setting, a manual switch lasts the session. (b) Allow a fixed list of preference keys in browser storage and change the test that requires storage to be empty. (c) Store preferences on the server | **(a)** now, **(c)** when the platform offers it. The local console's port is chosen when its server starts, so storage would not reliably persist anyway |
| D7 | Test tooling | Vitest and Testing Library for components; Storybook as the component catalogue; Playwright for page tests and qualification | As listed. All are development dependencies and stay out of the shipped licence inventory |
| D8 | Editors | SQL: CodeMirror 6 (already in the build through JupyterLab). Notebook: restyle the embedded JupyterLab notebook, or rebuild the prototype's own cells | CodeMirror 6 for SQL. Keep JupyterLab and restyle it with the tokens; the prototype's notebook is a visual reference only. [Proof 0.6](proofs.md#06-jupyterlab-inside-the-new-shell) shows it works in both themes and both profiles: the dark theme is a mapping of JupyterLab's `--jp-*` properties to the tokens |
| D9 | Pages with no backend | (a) Not shown until the backend exists. (b) Shown with sample data and a "preview" mark | **(a)**. The prototype stays available as the reference for them |
| D10 | Narrow screens | The current tests require no horizontal scroll at 390 px. The prototype's workbench pages have fixed pane widths | Keep the rule for padded pages. Workbench pages stack their panes below 1024 px |
| D11 | Where the prototype differs from itself | [What the library settles](components.md#what-the-library-settles) lists 13 inconsistencies and the rule proposed for each (for example: every destructive action is confirmed) | Accept the list as the agreed deviations from the prototype |

## How the work is organised

| Milestone | Contents | Visible result |
| --- | --- | --- |
| M0 | Phase 0: decisions and proofs | None. A short report and a go or no-go on the stack |
| M1 | Phases 1 to 4: foundation, component library, API layer, shell | None in the shipped console. The new app runs on sample data and against a real binary, with the shell and proving pages |
| M2 | Phase 5: the pages the current local console has | **Cutover 1**: the local console is the new one |
| M3 | Phase 5, second part: pages that are new and ready (roles, extensions, backups, versions, settings) | New capabilities, each shipped as it is finished |
| M4 | Phase 6: governed pages | **Cutover 2**: the governed console is the new one; the old code is deleted |
| M5 | Phase 7: pages that wait for the platform | Each ships when its backend does |

Working rules:

- Work lands on `main` of `supabricks/console` in small pull requests. Until a
  cutover, the shipped build is the current console, unchanged.
- The platform takes a new console only when its `console` submodule pin moves.
  A pin bump runs the whole release qualification, so pins move at milestones,
  not per pull request.
- Every pull request keeps `npm run build` producing `dist/console.json` and
  `build/console-source.json` exactly as today.
- The prototype in `prototype/` is frozen as the visual reference. It is not
  edited to match the new console; agreed deviations are recorded in the page
  chapters.

## Phase 0: decisions and proofs

Throwaway code on a spike branch. Output: one report in
`docs/redesign/proofs.md`, and answers to D1 to D11. Size: **M**.

| Step | Proof | Passes when |
| --- | --- | --- |
| 0.1 | **Policy and asset check.** Build the prototype as it is, with a root base path, and serve it from a real `supabricks` binary in the local profile and in the governed profile | The report lists every CSP violation and every refused asset by library. Expected problems: fonts other than `.woff2`, `next-themes`, `<style>` insertion by Radix, `react-remove-scroll`, `sonner`; and in the governed profile, anything that needed the nonce |
| 0.2 | **Fixes for 0.1.** Pass the nonce to Radix and `react-remove-scroll`; move sonner's and any other injected styles into the static stylesheet; replace `next-themes`; confirm React `style` props on Radix popovers and Recharts are allowed | The same build loads with no violation in both profiles, or the report names what cannot be fixed in the console and needs the platform (a nonce on the governed page) |
| 0.3 | **Routing with the launch link.** Hash routes, launch token consumed and removed before the router starts, reload on a deep route, back and forward | A deep link survives reload in both profiles; the token never appears in history |
| 0.4 | **`/api/v1` from the browser.** Session, `X-CSRF-Token`, one list, one change with `Idempotency-Key` and `If-Match`, one `202` operation polled to completion, one lost reply recovered by key; the same list through the governed `api` command | A 100-line client does all of it. Also answers: can one project's console read another project through `/api/v1`, or only its own |
| 0.5 | **Development loop.** Vite dev server forwarding `/api` to a real binary, with `Host`, `Origin` and `Sec-Fetch-Site` rewritten | Hot reload works against real data, or the report says why not and the fixture transport is the only dev mode. **Done:** it works; only `Host` and `Origin` need rewriting |
| 0.6 | **JupyterLab inside the new shell.** The existing notebook widget mounted in a Tailwind page: reset-style collisions, the nonce path for typestyle and CodeMirror, a dark theme | A notebook runs a cell in both themes without a violation; the report lists the CSS that must be scoped |
| 0.7 | **Two apps in one build.** New app and current app selected at start; only one app's stylesheet loads | Cutover 1 can ship the new local console with the current governed console in the same `dist/`. **Done:** one start-up script and one build setting; see [proof 0.7](proofs.md#07-two-apps-in-one-build) |
| 0.8 | **Build limits.** File count, sizes and types of a build that contains the prototype's stack plus JupyterLab, with one lazy chunk per section | Under 256 files and 20 MiB with room to spare; a script that checks it. **Done:** 86 files at cutover 1; see [proof 0.8](proofs.md#08-build-limits) |
| 0.9 | **Governed sign-in and the relay.** Added after 0.4 and 0.5 stopped at the signed-out page: a real provider, sign-in from the new console, `/api/v1` through the control endpoint, two people, session end, the development server | A person signs in and works through the relay; what ends a session and how the page recovers is known. **Done:** 39 checks; see [proof 0.9](proofs.md#09-governed-sign-in-and-the-relay) |

## Phase 1: foundation

Size: **L**. No visible change in the shipped console.

| Step | Work |
| --- | --- |
| 1.1 | Move the current app to `src/legacy/` in one mechanical pull request. No behaviour change; every existing script passes unchanged |
| 1.2 | Add the start-up script and the build setting that select the app per profile, as in [proof 0.7](proofs.md#07-two-apps-in-one-build); run the notebook qualification suite on the combined build before its first release. Add the directory layout from [components.md](components.md#layers): `src/ui`, `src/components`, `src/features`, `src/api`, `src/app`, `src/lib` |
| 1.3 | Tailwind 4 and the token stylesheet lifted from `prototype/src/index.css`; the two variable fonts as `.woff2` only; licence entries for both |
| 1.4 | Theme: applied by the app's own module before first render, following D6 |
| 1.5 | Lint and type rules: strict TypeScript, oxlint, and an import-boundary rule that enforces the layers (`ui` and `components` cannot import `api` or a feature) |
| 1.6 | **Contract server** for CI: a small static server in `scripts/` that reproduces the platform's rules: the two content security policies, the allowed file types, no query strings, no fallback to `index.html`, the nonce meta tag in local mode only. Page tests run against it, so a violation fails in this repository and not weeks later in the platform's release run |
| 1.7 | **Build checks** in CI: `check-build.mjs` from [proof 0.8](proofs.md#08-build-limits) for file types, count and size of `dist/`, and the first-page size of the current console during the cutover period; no storage writes; licence inventory complete for every runtime dependency |
| 1.8 | Test harness: Vitest with Testing Library; Storybook; Playwright projects for catalogue screenshots, page tests on the contract server, and real-binary qualification |
| 1.9 | Console CI runs: types, lint, unit tests, build, build checks, catalogue, page tests. The existing scripts keep running against the current app |

## Phase 2: component library

The catalogue, contracts and prototype sources are in
[components.md](components.md). Waves 1 to 4 are built before page work
starts; wave 5 is built with the pages. Size: **L**.

To keep the library honest, each wave ends with proving pages rendered on the
fixture transport, and a contract is frozen only after two pages use it.

| Wave | Contents | Proving pages (on sample data) |
| --- | --- | --- |
| 1 | Tokens, fonts, the 31 primitives with the fixes from phase 0, `IconButton`, `Chip`, `CountBadge` | The catalogue itself, in both themes |
| 2 | Page furniture: `PageHeader`, `Section`, `Stat` and `StatStrip`, `RouteTabs`, `Callout`, `Empty`, `DetailSheet`, `MasterDetail`, `DangerZone`, `SettingRow`, `FormSummaryAside`, `WizardFrame`, `WorkbenchLayout`, the four page states | Project settings; Database detail frame with an empty tab |
| 3 | Data display: `DataTable`, `ListToolbar`, `RowActions`, `KeyValueList`, `RowList`, `Timeline`, `Meter`, `StackedBar`, `SlotMeter`, `MetricChart`, `StatusBadge`, copy and code blocks, `Tree`, `Pager`, `FlowDiagram`, and the two large builds, `DataGrid` and `CodeEditor` | Databases list; Pipeline runs; a workbench with a tree, an editor and a grid |
| 4 | Forms, dialogs and feedback: `FormField`, `NameField`, `RadioCard`, `ToggleCard`, `SegmentedControl`, `FileDropzone`, `ConfirmDialog`, `ConfirmDelete`, `ReviewDialog`, `PendingChangesBar`, the secret dialogs, toast helpers | Provision database dialog; New import wizard on fixtures |
| 5 | Domain components, in the feature that owns them | Built in phase 5 with the first page that needs each |

`DataGrid` and `CodeEditor` are the two components the prototype only imitates
(a plain table and a textarea). Each is an **M** on its own and both are
needed by the first workbench page. Start them at the beginning of wave 3.

### Definition of done for a component

- It is in the right layer and passes the import-boundary rule. It takes
  values, slots and callbacks; it does not fetch.
- Props are typed. State that matters outside it is controlled.
- It has a catalogue entry showing every variant and state (default, hover,
  focus, disabled, loading, empty, error, long content) in both themes.
- Behaviour tests cover keyboard use, focus handling and its accessible role
  and name. Automated accessibility checks pass on its catalogue entry.
- Catalogue screenshots exist for both themes and are reviewed against the
  prototype.
- It renders with no content security violation under the contract server in
  both profiles.
- The table in [components.md](components.md) is updated: which prototype
  copies it replaces, and any change to its contract.

## Phase 3: API layer

Runs in parallel with phase 2; neither depends on the other. Design in
[backend-integration.md](backend-integration.md#the-api-layer). Size: **L**.

| Step | Work |
| --- | --- |
| 3.1 | Transport interface with the local implementation: session bootstrap from the launch link, both CSRF headers, deadlines, `ApiProblem` |
| 3.2 | Generated types and client for `/api/v1` from the platform's OpenAPI document at the pinned commit; a CI check that they are current |
| 3.3 | Typed workspace commands for notebooks, environment, catalog, project definition, apply and packages, starting from the current `src/api.ts` |
| 3.4 | Query layer: key scheme, default polling rules, pause when the tab is hidden, invalidation helpers, the session-lost path |
| 3.5 | `useOperation` over the four operation families, with lost-reply recovery, and unit tests that inject a lost reply for each family |
| 3.6 | Capability registry, `useProfile`, `useCapability`; the route table reads it |
| 3.7 | Fixture transport, seeded from the prototype's sample data and typed by the generated types; delay, failure and lost-reply injection |
| 3.8 | `src/lib`: limits, formatters on one clock, name validators, typed route helpers |
| 3.9 | Governed transport and typed control commands. Can wait until phase 6 |

## Phase 4: shell

Size: **M**. Chapter: [App shell](pages/01-shell-and-project.md#app-shell).

| Step | Work |
| --- | --- |
| 4.1 | One typed route table: path, title, sidebar label, breadcrumb, section, profiles, capability, lazy component. The sidebar, breadcrumbs and command palette are generated from it |
| 4.2 | `AppSidebar` with project and installation levels, collapse to a rail, `ProjectSwitcher`, `DatabaseSwitcher`, `BranchSwitcher` |
| 4.3 | `TopBar`, `Breadcrumbs`, `CommandPalette`, `UserMenu`, `ThemeToggle` |
| 4.4 | Page states wired once: loading, error, not found, unavailable; unknown routes and unknown tab segments |
| 4.5 | Session screens: local "session closed", version mismatch, runtime needs attention; governed "session ended", which signs in again in a small window and keeps the page ([proof 0.9](proofs.md#09-governed-sign-in-and-the-relay)). Project switch: a route change for sections served by `/api/v1` ([proof 0.4](proofs.md#04-apiv1-from-the-browser)); `project.reopen` with the limit of four open consoles explained for the sections still on the older routes |
| 4.6 | A store above the router for unsaved editor documents, so that leaving the SQL editor or a notebook and coming back keeps the work, as the current console does by hiding views instead of unmounting them |
| 4.7 | Shell tests: navigation by keyboard, palette, deep link and reload, a launch link opened in an already-open tab, session loss, 390 px |

## Phase 5: pages, local profile

### The loop for one page

Every page goes through the same steps, in one to three pull requests.

1. **Read its chapter** and screenshot. List the deviations already agreed.
2. **Data.** Add the query hooks and mutations it needs to `src/api/queries`,
   and the fixtures for its states: full, empty, error, not permitted, at a
   limit.
3. **Domain components.** Build the wave 5 components it introduces, each to
   the component definition of done.
4. **Compose the page** from library components. A pattern that exists in the
   library is never written inline; a pattern that does not exist is added to
   the library first.
5. **Page tests** on the fixture transport under the contract server.
6. **Qualification checks** against a real binary: port the checks that cover
   this page from the current scripts, with role and name locators.
7. **Review** side by side with the prototype screenshot in both themes, then
   update the chapter with what changed.

### Definition of done for a page

- It matches its prototype screenshot at 1440 px in both themes, apart from
  deviations written in its chapter.
- It is composed from library components, with no inline copy of a pattern the
  library has.
- It has loading, empty, error and unavailable states, and a filtered-empty
  state where it has a filter.
- Every destructive or irreversible action is confirmed; deletes that the
  prototype confirms by typed name still are.
- Every change goes through a mutation or `useOperation` with an idempotency
  key; the lost-reply path has a test.
- Stale data is handled: a conflict refetches and keeps what the person typed.
- Limits come from `src/lib/limits.ts`.
- Its route is in the route table; a deep link and a reload work; an unknown
  sub-route is handled.
- It is usable by keyboard, every control has an accessible name, and padded
  pages do not scroll sideways at 390 px.
- Page tests pass on fixtures; the ported qualification checks pass against a
  real binary, including the standing assertions: no content security
  violation, no request off the origin, nothing in browser storage.
- Its entry in the capability registry is correct for both profiles.

### Order

First the pages the current local console already has, so that cutover 1 loses
nothing. Each page is built to what the backend offers today, which through
`/api/v1` is often more than the current console shows (branches at a point in
time, paged tables, role management).

| Step | Pages | Template | Introduces | Surface | Checks ported from | Size |
| --- | --- | --- | --- | --- | --- | --- |
| 5.1 | Projects; create project | List | `ProjectSwitcher` data, create dialog | v1, ws | `project-create.mjs` | S |
| 5.2 | Databases list and Provision; Database detail frame, Overview, Connect, Compute (suspend and resume), Settings | List; Detail with tabs | `EngineDot`, `ConnectionDetails`, `SnippetTabs` in use | v1 | `workspace.mjs` (lifecycle part) | M |
| 5.3 | Branches | List with graph | `BranchTree`, `BranchLanes`, branch point form | v1 | `workspace.mjs` | M |
| 5.4 | SQL editor (PostgreSQL) | Workbench | `ObjectTree`, `EngineTargetBar`, `DocumentTabs`, `ResultsPanel`, `SavedQueryList` | v1 | `workspace.mjs` (query, cancel, saved queries, limits, lost reply) | L |
| 5.5 | Table editor as a browser; Object explorer | Workbench | `TableStructure`, `ColumnSpecTable`, `Pager` in use | v1 | `workspace.mjs` (preview) | M |
| 5.6 | Imports; New import | List; Wizard | Import steps on `WizardFrame`, `FileDropzone`, load `Timeline` | v1 | `ingestion.mjs`, `formats.mjs` | M |
| 5.7 | Pipelines; New pipeline; Pipeline detail: Overview, Runs, Tables, Settings | List; Wizard; Detail with tabs | `ModeCards`, `ModeSettings`, `SyncFlow`, `SyncRoute`, `Freshness`, `VersionRef` | v1 | `sync.mjs` | L |
| 5.8 | Spark SQL editor; Sessions; Versions | Workbench; List | `ContextBar`, `SlotMeter` in use, `TableSchemaList` | v1 | `analytics.mjs` | M |
| 5.9 | Notebooks; Python environment; Notebook editor | List; Settings; Workbench | `NotebookFrame`, `KernelBar`, `EnvironmentPackages`; dialogs replacing `window.prompt` and `window.confirm` | ws | `notebooks.mjs`, `environments.mjs`, `qualify-notebooks.mjs`, `qualify-environments.mjs`; start from the spike's notebook page and fix the three faults listed in [proof 0.6](proofs.md#three-faults-found-in-the-current-embed) | L |
| 5.10 | Catalog: Tables, Publications, Shared datasets | Detail with tabs | `PublishWizard`, `LineageFlow` (without lineage data) | ws | `qualify-catalog.mjs` | M |
| 5.11 | Definition: Definition, Files, Deploy, Package | Detail with tabs | `DependencyGraph`, `PlanSteps`, package transfer on `useOperation` | ws | `projects.mjs` | L |
| 5.12 | Overview | Dashboard | Project map on `FlowDiagram`, activity from operations | ws, v1 | `qualify.mjs` (launch, overview) | M |
| 5.13 | **Cutover 1** (below) | | | | | M |

Then the pages that are new to the console and ready today. Each ships when
finished.

| Step | Pages | Template | Introduces | Surface | Size |
| --- | --- | --- | --- | --- | --- |
| 5.14 | Database: Roles; Extensions | Matrix; List | `PermissionMatrix` (role by privilege form), `ToggleCard` in use, `CopyOnceSecretDialog` for the new role's password | v1 | M |
| 5.15 | Database: Backups | Dashboard and list | `RestoreTimeline`, restore to a new branch | v1 | M |
| 5.16 | Project settings; Administration: Server (version only) | Settings form | `InlineSaveField`, `DangerZone` in use | v1 | S |
| 5.17 | First run, without sample tables | Form with summary | Tour steps on `Timeline` and `FormSummaryAside` | v1 | S |

### Cutover 1

1. All checks named by the platform's release gates pass against the new local
   console. The gates count checks by name (49 console checks of which 10
   start `PK06 `, 16 environment, 13 notebook, 11 catalog), so the ported
   scripts keep the script file names, arguments and check names; only the way
   they find elements changes.
2. The build flag's default becomes the new app for the local profile. The
   governed profile still loads the current governed console from
   `src/legacy/`.
3. The local half of `src/legacy/` and the scripts it alone needed are
   deleted.
4. A platform pull request moves the `console` pin. That runs
   `native-release.yml` and `catalog-probe.yml` in full.
5. The old documents listed in
   [what this supersedes](README.md#what-this-supersedes) are marked as
   superseded.

## Phase 6: governed profile

Size: **L**. Starts with the design pass from D2 for the work the prototype
does not draw.

| Step | Pages | Surface | Checks ported from |
| --- | --- | --- | --- |
| 6.1 | Governed transport, typed control commands, Sign in, the shell's person menu and project switcher by deployment. The transport, the sign-in rules (a fresh binding before each post; no context call from a signed-out page) and the session end follow [proof 0.9](proofs.md#09-governed-sign-in-and-the-relay), whose provider setup (`idp.py`) becomes the governed test fixture | gc | `governed-qualify.mjs` (sign-in, session) |
| 6.2 | Governed data work: SQL with a capability, saved sources, admitted executions, archive import and export, snapshot build | gc | `governed-qualify.mjs` |
| 6.3 | Governed sync and publication on the pages from 5.7 and 5.10 | gc | `governed-sync.mjs`, `qualify-catalog.mjs` |
| 6.4 | Access: Roles, Data permissions, Run permissions, Catalog grants, Access log | gc | `governed-qualify.mjs`, `governed-audit-test.mjs` |
| 6.5 | Administration: People, Groups, Service accounts (create and revoke), Audit log | gc | `governed-qualify.mjs` |
| 6.6 | **Cutover 2**: the 14 named governed checks pass; the flag and `src/legacy/` are removed; the platform pin moves | | |

Introduced here: `Who`, `SubjectPicker`, `EffectiveAccess`, `GrantDialog`,
`GrantList`, `PermissionMatrix` in draft mode with `ReviewDialog`,
`EventTable`.

The governed page has no style nonce. [Proof 0.2](proofs.md#02-fixes-for-01)
showed that the library does not need one, and
[proof 0.6](proofs.md#06-jupyterlab-inside-the-new-shell) showed the same for
the notebook: the same build is clean in both profiles.

## Phase 7: pages that wait for the platform

Built when the backend lands, through the same loop. The prototype and the
page chapters remain the specification. Order follows the platform's schedule;
listed by how much each unblocks.

| Backend | Pages and parts |
| --- | --- |
| #297 Jobs | Jobs list, All runs, New job, Job detail (Runs, Settings): `TriggerEditor`, `RunHistoryDots`, `RunDurationBars`, `AccessChecklist`, `KeyValueEditor` |
| #298 Alerts | Alerts, Rules, Destinations, the bell: `SeverityBadge`, `MultiSelectMenu` |
| #300 Usage | Usage, Administration usage, usage figures on Overview: `StackedBar` |
| #247, #248 Metrics and activity | Observability tab; sparklines on database overview |
| #299 Secrets | Secrets: `WriteOnlyValue`, `SecretValueDialog` |
| #258, #259, #260 | Row editing and table design in the table editor with `PendingChangesBar`; the rest of the object explorer |
| #261, #273 | SQL history, several statements, `PlanTree` |
| #244, #245, #246 | Compute sizing with `SizePicker`; storage figures |
| #296, #254, #255, #256 | Restore in place and history; retention window; schema diff; branch reset |
| #249 | API keys tab |
| #302 to #309 | Invitations, group management, sessions, Sign-in settings, audit filters, access explanation |
| #275 to #283, #264 to #269 | Notebook, catalog and sync additions listed in the feature map |

## Testing

| Layer | Tool | Runs | What it proves |
| --- | --- | --- | --- |
| Static | TypeScript, oxlint, import-boundary rule, build checks | Every pull request | Types, layers, shippable `dist/`, licences |
| Component | Vitest, Testing Library | Every pull request | Behaviour, keyboard, accessible names of library components and hooks, including `useOperation` with injected lost replies |
| Catalogue | Storybook, Playwright screenshots, automated accessibility checks | Every pull request | Every variant and state in both themes; visual regressions in the library |
| Page | Playwright on the built app, fixture transport, contract server in both policies | Every pull request | Each page's states and flows; no content security violation; no storage; no external request |
| Qualification | Playwright against a real `supabricks` binary | Platform CI on a pin bump; locally and on demand before one | The console works against the platform; the release gates' named checks |
| Visual parity | Side-by-side report: the page on fixtures next to its prototype screenshot | Page review | The page looks like the prototype. A review aid, not a gate |

Notes:

- The fixture transport is seeded from the prototype's sample data, so a page
  on fixtures shows the same rows as its prototype screenshot. That makes the
  side-by-side comparison direct.
- The current scripts find elements by about 680 locators, 120 of them CSS
  selectors tied to the current markup, and depend on native `<select>`,
  `<details>`, `window.prompt` and `window.confirm`. They cannot be kept. The
  ported checks use role and accessible-name locators through page objects in
  `scripts/pages/`, one per page, so a later markup change touches one file.
- Qualification runs only in the platform repository today, so a console
  change can break a release without a failing check in the console
  repository. The contract server and page tests close most of that gap.
  Closing the rest needs a workflow that runs the qualification scripts
  against a published platform build; that is a platform decision.
- Three assertions change at cutover and need agreement with whoever owns the
  gates: "the URL is exactly the origin" becomes "the URL carries no launch
  token"; storage stays empty under D6 (a); dialog handlers for
  `window.prompt` and `window.confirm` become in-page dialogs.

## Risks

| Risk | Effect | Handling |
| --- | --- | --- |
| A library cannot meet the governed content security policy | Dialogs, selects, toasts or scroll areas break when governed | Settled by proofs 0.1, 0.2 and 0.6, including CodeMirror and JupyterLab: no nonce is needed. Every new dependency is run through the probe before it is adopted |
| The release gates are coupled to check names and counts | A pin bump fails the release run | Keep script names, arguments and check names; port checks page by page; run the whole suite locally before each cutover |
| Two API surfaces stay for a long time | Two clients to maintain; `/api/workspace` cannot be retired | All differences are inside `src/api`. Ask the platform for `/api/v1` routes for the remaining domains |
| The prototype shows features the platform lacks | A console that looks finished and is not | Pages without a backend are not shown (D9). The feature map says what is left out of each page |
| The library is built ahead of real use and guesses wrong | Rework | Proving pages per wave; contracts frozen after two uses; `DataGrid` and `CodeEditor` start early |
| The governed profile has work the prototype does not draw | Features lost at cutover 2 | Design pass before phase 6; cutover 2 requires the 14 governed checks |
| JupyterLab styles collide with Tailwind's reset; no dark theme | The notebook looks wrong or leaks styles | Closed by [proof 0.6](proofs.md#06-jupyterlab-inside-the-new-shell): no scoping is needed, the dark theme is a mapping of `--jp-*` properties to the tokens, and restyling goes through those properties because Tailwind's layered utilities lose to JupyterLab's rules |
| Build grows past 256 files or 20 MiB | The console does not start | Build check in CI from phase 1; one lazy chunk per section, not per page |
| Connection limit of 16 with one request per connection | Dropped requests under heavy polling or several tabs | Polling budget in the query layer; pause when hidden |
| Unsaved editor work is lost on navigation | Regression from the current console, and a failing check | Document store above the router (step 4.6) |
| A governed session ends after the provider's token lifetime (five minutes on a default Keycloak) and is not renewed | People are signed out in the middle of work, and a full-page sign-in discards the page | Sign in again in a small window (step 4.5); the document store (step 4.6) for the case where the page does reload; ask the platform to renew sessions ([proof 0.9](proofs.md#09-governed-sign-in-and-the-relay)) |
| The governed console can leave a request unanswered just after it starts | An empty page on first open, and page tests that time out now and then | Warm-up in the test setup (`warm.py`); log unanswered requests when a wait times out; ask the platform to fix it |
| The plan is long and the old console keeps changing | Fixes made twice | Freeze features in the current console during M2; bug fixes only |

## What this plan does not cover

- Platform work. The issues are listed in
  [backend-integration.md](backend-integration.md#backend-work-the-console-is-waiting-for);
  scheduling them is the platform's plan.
- New design. Where the prototype has no drawing (governed data work, the
  local signed-out screen, loading and error states), the plan names a design
  pass and uses the library's patterns.
- Dates. Sizes are relative; the first real estimate should follow phase 0.
