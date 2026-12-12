# lib

What every layer may use and nothing here depends on: the clock, the
formatters, the platform's limits and name rules, and the addresses of the
pages. See [the source layout](../README.md).

| File | What it is |
| --- | --- |
| [`clock.ts`](clock.ts) | `now`, `setClock`, `useNow`: the one clock |
| [`format.ts`](format.ts) | `formatCount`, `formatCompact`, `formatBytes`, `formatPercent`, `formatDuration`, `formatDate`, `formatDateTime`, `formatRelative`, `isPast`, `byteLength` |
| [`limits.ts`](limits.ts) | `LIMITS`: the platform's limits a page shows or enforces; `within`, `clamp` |
| [`names.ts`](names.ts) | `NAMES`: what each kind of name must be; `nameProblem` |
| [`routes.ts`](routes.ts) | `routes`: the address of every page; `placeOf`, `hrefOf` |
| [`theme.ts`](theme.ts) | The theme, which follows the system until the user chooses |
| [`style-singleton.ts`](style-singleton.ts) | Stands in for the package `react-style-singleton`, so that locking the page's scrolling behind an overlay adds no `<style>` element. See [the primitives](../ui/README.md#libraries-that-would-add-a-style-element) |

## One clock

Everything that says "5 minutes ago", or asks whether something has
expired, reads the time from `now()`. A page cannot show two ideas of now,
and a story, a test, or a page on fixtures sets it:

```ts
const restore = setClock(() => Date.parse(fixture.world.now()));
```

A component that shows a relative time passes `useNow()`, so what it shows
keeps up while it is on screen:

```tsx
const at = useNow();
<span title={formatDateTime(branch.created_at)}>{formatRelative(branch.created_at, at)}</span>
```

## Formatters

One way to write each kind of value, so it reads the same on every page.

| Value | Written | With |
| --- | --- | --- |
| A count | `184,302` | `formatCount` |
| A large number, where space is short | `2.8M` | `formatCompact` |
| A size | `58.2 MiB` | `formatBytes` |
| A share | `80%` | `formatPercent(0.8)` |
| A duration | `850 ms`, `12.4 s`, `3 min 20 s`, `2 h 5 min` | `formatDuration` |
| A day | `2026-10-09` | `formatDate` |
| A moment | `2026-10-09 14:05`, or `2026-10-09 14:05 UTC` | `formatDateTime` |
| How long ago, or how far ahead | `5 minutes ago`, `in 3 days` | `formatRelative` |
| Nothing | `—` | every one of them, given `null` |

- **Sizes are in binary units** (KiB, MiB, GiB), which is how the
  platform's limits are stated: 100 MiB is 104,857,600 bytes.
- **A date is written year first**, so it cannot be misread, and in the
  reader's own time unless `utc` is asked for, which says so. An audit log
  asks for it.
- **Nothing asks the browser for its locale.** The console is in English,
  and the output is the same in every browser and on every machine that
  runs the tests.
- **The API sends times as text**; every formatter takes that text, a
  number or a `Date`.
- **`byteLength`**, because the platform limits a statement and a
  requirement by bytes, not by characters.

## Limits

A page never writes one of the platform's numbers. `LIMITS` has each once:

```tsx
<Hint>Up to {formatBytes(LIMITS.imports.fileBytes)}.</Hint>
const tooLong = byteLength(sql) > LIMITS.sql.statementBytes;
```

Those the API specification states are held to it by
[`src/api/rest/bounds.test.ts`](../api/rest/bounds.test.ts), which compares
them with [`bounds.ts`](../api/rest/bounds.ts), generated from the
specification at the pinned commit. A pin that changes one fails the build
until `limits.ts` follows. The rest are marked `(source)` in the file: they
are from the platform's source, and nothing checks them but reading.

## Names

`NAMES` has the rule for each kind of name, as a pattern and the same rule
in words. Create and rename use the same one:

```tsx
<NameField label="Name" rule={NAMES.database} taken={names} value={name} onChange={setName} />
const ready = nameProblem(name, NAMES.database, names) === null;
```

Each rule accepts only what the specification accepts, which the same test
checks with several hundred names. Two are narrower on purpose:

- **A project, a database and a branch are asked for in small letters.**
  The platform also takes capitals and stores them as small letters; the
  console asks for the name as it will be kept.
- **A table or column an import makes** may not have a control character.

## Addresses

A link is made with `routes` and never written out:

```tsx
<Link to={routes.database(database.name, "backups")}>Backups</Link>
<Link to={routes.sql({ database, branch, schema, name })}>Query</Link>
```

- **A link from one tool to another carries what was selected**: the table
  open in the table editor is the table the SQL editor starts on. The page
  that receives it reads the selection with `placeOf`, the reverse of the
  same code.
- **Things are addressed by name**, as a person reads them, and the
  addresses are the prototype's. A page resolves a name to an ID through
  the list it already has.
- **What a page is showing is in the fragment**, after a `?`. The console's
  server refuses a real query string.
- **A page with tabs has its first tab at its own address**:
  `routes.database("app")` and `routes.database("app", "overview")` are
  the same.
