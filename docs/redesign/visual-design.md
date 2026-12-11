# Visual design

[Redesign home](README.md) · [Pages](README.md#page-chapters) · [Components](components.md) ·
[Backend integration](backend-integration.md) · [Implementation plan](implementation-plan.md)

The clickthrough prototype in [`prototype/`](../../prototype/README.md) is the
visual target for the console. This document records its design language as it
is written in the prototype source, so that the production console can be built
to look the same. Where a value is quoted, it comes from
[`prototype/src/index.css`](../../prototype/src/index.css),
[`prototype/src/components/common.tsx`](../../prototype/src/components/common.tsx),
[`prototype/src/App.tsx`](../../prototype/src/App.tsx) or the `components/ui`
primitives.

It replaces the visual direction in [design-system.md](../design-system.md) and
the layouts in [wireframes](../wireframes/README.md), which predate the
prototype. See [what this supersedes](README.md#what-this-supersedes).

![Project overview, light theme](screenshots/overview.png)

![Project overview, dark theme](screenshots/dark/overview.png)

## Principles the prototype follows

These are visible in the code and should survive the rebuild.

1. **Two engines, two colours.** Petrol marks the transactional engine
   (PostgreSQL); ochre marks the analytical one (Spark, notebooks, jobs,
   catalog). The logo mark is three petrol rows meeting two ochre columns. The
   colour appears on section icons, engine switches, chart series and the
   project map, and nowhere as decoration.
2. **Status is always a word.** A status mark (filled, hollow or pulsing dot)
   only reinforces a visible label. Colour alone never carries state.
3. **Content sits on the page, not in cards.** Section titles sit directly on
   the page background; only the content block is boxed. Figures sit in a strip
   separated by hairline rules, not in tiles.
4. **Context stays visible.** Project, database and branch are always in the
   sidebar and the top bar. Editors add engine, data version and environment.
5. **Destructive actions state their consequence** and require typing the
   resource name.
6. **Dense but quiet.** A 14 px root size, 32 px controls, one accent colour,
   neutral greys with a slight petrol cast, and almost no motion.

## Colour

Colours are CSS custom properties on `:root` and `.dark`, mapped to Tailwind
colour utilities through `@theme inline` (so `bg-card`, `text-muted-foreground`,
`text-oltp`, `border-warning/50` and so on resolve to these values).

### Surfaces and text

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--background` | `#ffffff` | `#0d1518` | Page, top bar |
| `--foreground` | `#0e1b20` | `#e4ecee` | Body text |
| `--card` / `--card-foreground` | `#ffffff` / `#0e1b20` | `#121c20` / `#e4ecee` | Boxed content of a section |
| `--popover` / `--popover-foreground` | `#ffffff` / `#0e1b20` | `#162227` / `#e4ecee` | Menus, popovers, dialogs |
| `--muted` | `#f1f4f4` | `#18252a` | Quiet fills: code blocks, copy fields, hover |
| `--muted-foreground` | `#55676d` | `#8fa3a9` | Secondary text, labels, captions |
| `--secondary` / `--secondary-foreground` | `#ebeff0` / `#0e1b20` | `#1b2a30` / `#e4ecee` | Secondary buttons and badges |
| `--accent` / `--accent-foreground` | `#e6f0f2` / `#083f4c` | `#143139` / `#bfe6ee` | Selected and highlighted rows |
| `--border` | `#dfe5e6` | `rgb(255 255 255 / 9%)` | Hairlines, box outlines |
| `--input` | `#c9d2d4` | `rgb(255 255 255 / 15%)` | Form control outlines |
| `--ring` | `#2b8ea3` | `#56b9cb` | Focus ring |

### Brand, engines and state

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--primary` / `--primary-foreground` | `#0b5c6e` / `#ffffff` | `#56b9cb` / `#06222a` | Primary buttons, links, active line-tab underline |
| `--oltp` | `#0b5c6e` | `#56b9cb` | PostgreSQL: Database section icon, engine switch, default sparkline |
| `--olap` | `#b4761a` | `#e0a84a` | Analytical: Analytics, Notebooks, Jobs and Catalog icons, Spark engine, Delta tables |
| `--success` | `#1e7a4d` | `#5cc08d` | Running, healthy, succeeded, active, installed, resolved |
| `--warning` | `#9a5b00` | `#e0a84a` | Lagging, cancelled, idle in transaction, acknowledged |
| `--info` | `#3a5fa8` | `#8fb0f0` | Provisioning, scaling, starting, queued, invited |
| `--destructive` | `#b3261e` | `#f0766c` | Failed, blocked, open alert, destructive buttons |

`--primary` and `--oltp` are the same petrol. Sync, Alerts and Access use the
muted foreground for their section icons: they belong to neither engine.

### Chart series

| Token | Light | Dark |
| --- | --- | --- |
| `--chart-1` | `#0b5c6e` | `#56b9cb` |
| `--chart-2` | `#c4851f` | `#e0a84a` |
| `--chart-3` | `#7c8e94` | `#8fa3a9` |
| `--chart-4` | `#8a4b6e` | `#c98db0` |
| `--chart-5` | `#4f8a5b` | `#7fc08c` |

### Sidebar

The sidebar has its own surface tokens so it can sit a step away from the page:
`--sidebar` (`#f3f5f5` / `#0a1114`), `--sidebar-accent` (`#e3e9ea` / `#16242a`)
for hover and the active item, `--sidebar-border`, `--sidebar-ring`, and
`--sidebar-primary` (petrol).

### Theme switching

Dark mode is the class `dark` on `<html>` (`@custom-variant dark (&:is(.dark *))`).
The prototype stores the choice in `localStorage` under `sb-theme` and toggles it
from the top bar, the user menu and the command palette. It does not follow the
operating system setting.

## Typography

| Role | Family | Notes |
| --- | --- | --- |
| Interface | Hanken Grotesk Variable | `--font-sans`; also used for headings. Features `ss01`, `cv11`; antialiased |
| Code and identifiers | JetBrains Mono Variable | `--font-mono`; slashed zero on, contextual alternates (ligatures) off |

Both are loaded from `@fontsource-variable` packages and bundled by the build.
Nothing is fetched from a font service.

The root size is `14px` (`html { font-size: 14px }`), so `1rem` is 14 px.

| Element | Size | Weight | Other |
| --- | --- | --- | --- |
| Page title (`PageHeader` h1) | `1.6rem` (22.4 px) | 600 | `tracking-tight`, `leading-tight`, truncates |
| Stat figure | `1.55rem` | 600 | `tabular`, `leading-none` |
| Wordmark | 17 px | 600 | `tracking-tight` |
| Section title (`Section` h2) | 15 px | 600 | |
| Body, table cells, buttons | `text-sm` (14 px at this root) | 400 / 500 | |
| Secondary text, breadcrumbs, field labels, status labels | 13 px | 400 | Usually `text-muted-foreground` |
| Identifiers in running text (branch names, IDs) | 12.5 px mono | 400 / 500 | |
| Code blocks and copy fields | 13 px mono | 400 | `leading-relaxed` in blocks |
| Captions, stat sub-lines, sidebar group labels | 11 to 12 px | 400 | |
| Tags and counters | 10 to 11 px | 500 / 600 | |

Headings carry `letter-spacing: -0.011em`. Numbers that are compared down a
column use the `.tabular` class (`font-variant-numeric: tabular-nums`).
Descriptions are capped at about 72 to 78 characters per line.

## Space, shape and elevation

- **Radius.** `--radius: 0.5rem`. Derived radii: `sm` 0.6x, `md` 0.8x, `lg` 1x
  (boxes, buttons), `xl` 1.4x and up for large surfaces. Badges are pills.
- **Borders before shadows.** Boxes are `rounded-lg border bg-card`. Shadows are
  limited to floating layers (menus, dialogs) and a faint `shadow-xs` on the
  project switcher.
- **Control heights.** Default 32 px (`h-8`), small 28 px (`h-7`), extra small
  24 px (`h-6`), large 36 px (`h-9`). The top bar is 48 px (`h-12`). Sidebar
  sub-items are 28 px.
- **Page padding.** Padded pages use `mx-auto w-full max-w-[1240px] px-8 py-7`.
  A page header has `pb-5`. Sections are separated by the page's own vertical
  gap; a section header has `mb-2.5`; boxed content has `p-4` unless it is a
  flush table.
- **Icons.** Lucide, 16 px (`size-4`) by default, 14 px in small controls and
  breadcrumbs, 12 px in extra-small controls.

## Layout

The shell is a collapsible sidebar and an inset column with a sticky top bar.
[Chapter 1](pages/01-shell-and-project.md#app-shell) documents it in full.

```text
+----------------+----------------------------------------------------------+
| logo           | [=] project > section > page   [Branch]   [search] (!) ( ) |  48 px, sticky
+----------------+----------------------------------------------------------+
| Project        |                                                          |
|  Overview      |   Page title                               [actions]     |
|  Definition    |   One-line description                                   |
|  Usage         |                                                          |
|  Settings      |   Section title                            [actions]     |
| In this project|   +--------------------------------------------------+   |
|  Database   >  |   | boxed content                                    |   |
|  Sync       >  |   +--------------------------------------------------+   |
|  Analytics  >  |                                                          |
|  ...           |                         max width 1240 px, centred       |
| user menu      |                                                          |
+----------------+----------------------------------------------------------+
```

Two main-area modes exist:

| Mode | Container | Used by |
| --- | --- | --- |
| Padded | `max-w-[1240px] px-8 py-7`, page scrolls | Every list, detail, form, wizard and dashboard page |
| Full-bleed | `flex min-h-0 flex-1 flex-col`, panes scroll | Table editor, SQL editor (both engines), object explorer, notebook editor |

![SQL editor, a full-bleed workbench page](screenshots/sql.png)

The sidebar has two states of content. At the installation level (`/home`,
`/admin/*`, `/welcome/*`) it shows Projects and Administration. Inside a project
it shows the project switcher, the four project pages, then the sections
"In this project". A section expands to its pages; Database expands to a
database switcher and that database's tools. The sidebar collapses to an icon
rail.

### Page templates

Every page in the prototype is one of these compositions. The
[implementation plan](implementation-plan.md#order) names the template for
each page as it is scheduled.

| Template | Composition | Pages |
| --- | --- | --- |
| List | `PageHeader` with primary action, optional filter row, one flush table or card grid, row actions, `Empty` when there is nothing | Databases, Pipelines, Notebooks, Jobs, Runs, Alerts, Secrets, People, Groups, Service accounts, Import history, Access roles, Run permissions |
| Detail with URL tabs | `PageHeader` with status and actions, line tabs bound to a URL segment, each tab a stack of `Section`s | Database detail, Pipeline detail, Job detail, Catalog, Project definition |
| Dashboard | `PageHeader`, optional banner, `Stat` strip, grid of `Section`s | Project overview, Usage, Observability tab |
| Wizard | Step indicator, one step body at a time, Back and Next, final review | New pipeline, New import, Publish (in a dialog) |
| Form with summary | Two columns: stacked `Section`s of fields or steps on the left, a sticky summary card with the submit action on the right | New job, First run |
| Workbench | Full-bleed split panes: tree or list on the left, editor or grid in the centre, results or detail below or to the right, a toolbar above | SQL editor, Table editor, Object explorer, Notebook editor |
| Settings form | `PageHeader`, stacked `Section`s of labelled fields with a save action each, a danger section last | Project settings, Server settings, Database settings tab, Sign-in |
| Matrix | Principal rows by capability columns; changes apply at once or are collected and reviewed before applying | Data permissions, Catalog grants, the privilege form on database Roles |
| Log | Filter row and an ordered table of events with export | Audit log, Access log |

## Core patterns

These are the shared pieces every page is assembled from. Their contracts are
in [components.md](components.md).

### Page header

Title (h1), an optional tag beside it, an optional description below, and
actions aligned to the right on the title's baseline (`items-end`). It wraps on
narrow widths.

### Section

A titled group: `h2` plus optional description and right-aligned actions sit on
the page; the children sit in a `rounded-lg border bg-card` box. `flush` removes
the padding and aligns the first and last table cells to a 16 px inset, so a
table fills the box edge to edge.

### Stat strip

`Stat` is one figure: label (13 px, muted), value (large, tabular), optional
sub-line, optional sparkline, optional tag. It has only a left hairline
(`border-l pl-4`); several sit side by side as a strip, not as cards.

### Status

`StatusBadge` renders a dot and a capitalised word. The dot is filled, or hollow
for inactive states, and pulses while provisioning or starting.

| Tone | Statuses |
| --- | --- |
| Success | running, succeeded, healthy, active, installed, resolved |
| Warning | lagging, cancelled, idle in transaction, acknowledged |
| Info | starting, provisioning, scaling, queued, invited |
| Destructive | failed, blocked, open |
| Muted | suspended, idle, paused, stopped, disabled, skipped, and anything unknown |

Hollow mark: suspended, idle, paused, stopped, disabled, invited, skipped,
queued. Pulsing mark: provisioning, starting.

### Copyable values and code

`CopyField` is a labelled, single-line, monospace value with a copy button;
when it holds a secret, the secret is masked with dots until revealed.
`CodeBlock` is the multi-line form with the same masking. `CopyButton` turns
into a green tick for 1.2 s after copying and raises a toast.

### Buttons

| Variant | Look | Use |
| --- | --- | --- |
| `default` | Petrol fill, white text | The one primary action of a page or dialog |
| `outline` | Border on page background | Secondary actions, toolbar buttons |
| `secondary` | Grey fill | Quiet alternatives |
| `ghost` | No chrome until hover | Icon buttons, row actions |
| `destructive` | Red text on a 10% red fill | Delete, revoke, withdraw |
| `link` | Petrol text | Inline navigation |

Sizes: `default` (32 px), `sm` (28 px), `xs` (24 px), `lg` (36 px), and the
square `icon`, `icon-sm`, `icon-xs`, `icon-lg`. Buttons press down by one pixel
when active and show a 3 px focus ring.

### Tabs

Two looks from one component. The default is a segmented control on a muted
track (used for in-page toggles such as Results / Query plan / Messages). The
`line` variant is an underlined tab row with a petrol underline on the active
tab (used for page-level tabs that map to a URL segment).

### Feedback

- **Toasts** (Sonner) appear bottom-right for completed actions and copies.
- **Banners** span the content width under the page header for a condition that
  needs attention (for example a blocked sync on the overview).
- **Empty states** are a dashed, rounded box with a title and one line of help.
- **Dialogs** carry create and confirm flows; **sheets** slide in for detail
  beside a list.
- **Typed-name confirmation** (`ConfirmDelete`) guards every delete.

### Prototype-only chrome

`BackingTag` ("Needs backend", "API only"), the Backend status page and the
"Show backend tags" preference exist to review backend gaps. They are not part
of the product design and are not built. Their content moves to
[backend-integration.md](backend-integration.md).

## Motion

Motion is limited to control transitions, the pulsing status dot, sheet and
dialog entry, and one drawn line (`lane-draw`, 700 ms) on the project map when a
sync lane is fresh. `prefers-reduced-motion` disables the drawn line.

## Accessibility as built in the prototype

The prototype is not an accessibility audit, but these behaviours are present
and must be kept: every icon-only button has an `aria-label`; the breadcrumb is a
labelled `nav` with `aria-current="page"` on the last item; expandable sidebar
sections expose `aria-expanded`; focus is visible on every control
(`focus-visible:ring`); status is text; dialogs, menus, popovers, tabs, selects
and the command palette come from Radix primitives, which provide focus
trapping, return focus, Escape and arrow-key behaviour. The command palette
opens with Ctrl or Cmd K.

Contrast of the final palette, keyboard paths through each workbench, and
screen-reader labelling of tables and charts are checked per component and per
page during the build; see the
[definition of done](implementation-plan.md#definition-of-done-for-a-page).
