# Console redesign

The clickthrough prototype in [`prototype/`](../../prototype/README.md) is the
console we are building. These documents record what it looks like, what it is
made of, what the platform can serve today, and the order to build it in.

*Status: proposed · Written 2026-12-10 · Prototype branch
`prototype/console-clickthrough` · Platform read at `main` of 2026-10-13 ·
Current console read at `8a909b4f`*

## Read in this order

| | Document | What it answers |
| --- | --- | --- |
| 1 | [Visual design](visual-design.md) | What the console looks like: colour, type, spacing, layout, page templates, core patterns |
| 2 | [Page chapters](#page-chapters) | Every page: structure, components, interactions, data, backend status, with a screenshot |
| 3 | [Component library](components.md) | The reusable components behind those pages, in five build waves, with contracts for the important ones |
| 4 | [Backend integration](backend-integration.md) | Where each page gets real data, the API layer, long-running operations, what the platform lacks |
| 5 | [Implementation plan](implementation-plan.md) | Decisions needed, phases, the page order, definitions of done, testing, risks |

Results of the plan's first phase, as they come in: [Phase 0 proofs](proofs.md).

Reference inventories, with `file:line` evidence:

- [reference/existing-console.md](reference/existing-console.md): the
  console that shipped until 2026-12-11, now archived at the tag
  [`current-console-final`](https://github.com/supabricks/console/tree/current-console-final): its structure, every backend call it makes, its build contract and its
  tests.
- [reference/platform-api.md](reference/platform-api.md): what the platform
  serves to a browser, its limits, its content security policy, and how the
  platform builds and qualifies the console.

## What we found

1. **The prototype is a consistent design built from few parts.** 66 views
   reduce to nine page templates, about 65 shared components and about 50
   components that belong to one product area. Most of the prototype's markup
   is the same patterns written inline again and again, which is the case for
   building the library first.
2. **More of it can be built today than the prototype says.** A REST API,
   `/api/v1`, was added to the platform after the prototype's backend notes
   were written. Of 54 pages and tabs, 32 are ready, 14 can ship with parts
   left out and 8 wait for the platform (Jobs, Alerts, Secrets, Usage, API
   keys, Observability, Sign-in settings).
3. **The platform serves the console under strict rules the prototype has
   never run under.** Only five file types, no path routing, no query strings,
   no inline styles or scripts, and in the governed profile no style nonce at
   all. The plan tests the prototype's libraries against these before anything
   else.
4. **The current tests cannot be carried over.** They find elements by the
   current markup. The platform's release gates count their checks by name, so
   the checks are ported page by page and their names are kept.
5. **The prototype draws one console; the platform has two profiles.** The
   local profile has every tool and no identity. The governed profile has
   identity and fewer tools, plus work the prototype does not draw. This is
   the main product decision still open.

The decisions that need an answer before work starts are in the
[implementation plan](implementation-plan.md#decisions-needed).

## Page chapters

Each page has: route, screenshot, source files, purpose, structure, components,
interactions and states, data, and backend status. Each chapter ends with reuse
notes, which [components.md](components.md) merges into one library.

| Chapter | Pages |
| --- | --- |
| [1. Shell, home and project](pages/01-shell-and-project.md) | App shell (sidebar, top bar, command palette, alert bell), Sign in, Projects, First run, Project overview, Project definition (Definition, Files, Deploy, Package), Usage, Project settings, Administration: Usage and Server, Backend status |
| [2. Database](pages/02-database.md) | Databases list, Database detail (Overview, Connect, API keys, Compute, Observability, Roles, Extensions, Backups, Settings), Branches |
| [3. Data tools](pages/03-data-tools.md) | Table editor, SQL editor for PostgreSQL and for Spark, Object explorer, Imports, New import |
| [4. Sync, analytics, notebooks, catalog](pages/04-sync-analytics-notebooks-catalog.md) | Pipelines, New pipeline, Pipeline detail (Overview, Runs, Tables, Settings), Versions, Sessions, Notebooks, Python environment, Notebook editor, Catalog (Tables, Publications, Shared datasets) |
| [5. Jobs, alerts, access, administration](pages/05-jobs-alerts-access-admin.md) | Jobs (list, runs, new, detail), Alerts (list, rules, destinations), Access (Roles, Data permissions, Run permissions, Catalog grants, Secrets, Access log), Administration (People, Groups, Service accounts, Sign-in, Audit log) |

The "Backend status" tables inside the chapters repeat the prototype's own
notes from `backing.ts`, which are out of date. The
[feature map](backend-integration.md#feature-map) is the current answer.

## Screenshots

[`screenshots/`](screenshots/) holds one full-page capture per documented
route in the light theme, named after the route with slashes as dashes
(`#/databases/app/backups` is `databases-app-backups.png`), and four dark
captures in `screenshots/dark/`. They were taken from the prototype's dev
server at 1440 px wide with headless Chrome, with the "Show backend tags"
switch off. To retake them, start the prototype (`npm run dev` in
`prototype/`) and drive it with Playwright through the same route list.

## What this supersedes

The prototype was built after the earlier design documents and differs from
them. Where they disagree, these documents and the prototype win.

| Earlier document | Status |
| --- | --- |
| [Interactive wireframes](../wireframes/README.md) | Superseded. 17 page compositions with a different navigation and visual language |
| [Design system](../design-system.md) and [visual design reference](../design-system/README.md) | Superseded by [visual-design.md](visual-design.md). The tokens and IBM Plex fonts described there are not used |
| [Component architecture](../component-architecture.md) | Its layering and ownership rules are kept and restated in [components.md](components.md). Its proposed component APIs are superseded |
| [Page structure](../page-structure.md) | Superseded as a page inventory and route list by the page chapters. Its state contracts remain useful reading |
| [`prototype/SCREENS.md`](../../prototype/SCREENS.md) | The prototype's own inventory. Stale in places: it lists things that do not exist (an Activity page, a runtime status pill). The page chapters were written from the source, not from it |
| [`prototype/src/lib/backing.ts`](../../prototype/src/lib/backing.ts) | The backend status of each feature as of early October 2026. Superseded by the [feature map](backend-integration.md#feature-map) |
| [Current state](../current-state.md), [Jobs to be done](../jobs-to-be-done.md), [User flows](../user-flows.md), [Managed sync](../managed-sync.md) | Still current. They describe users and tasks, not layout |

Nothing in those documents has been edited. The plan marks them as superseded
when the [local console is complete](implementation-plan.md#local-console-complete).

## Keeping this current

- A page that is built updates its chapter: deviations from the prototype, and
  the real data source in place of the sample data.
- A component that is built updates its row in [components.md](components.md).
- When the platform adds a route or closes an issue, the
  [feature map](backend-integration.md#feature-map) changes, and the page
  moves up in the plan.
- The prototype is not edited to follow the console. It stays the reference
  for pages that are not built yet.
