# components

Patterns built only from `ui/`. No product vocabulary and no data fetching. See
[the source layout](../README.md).

A pattern takes values, slots and callbacks. It does not know what a database
or a pipeline is, and it does not fetch: the feature that uses it does. State
that matters outside it (which tab, which row, open or closed) is given to it
and reported back, not kept inside.

Each pattern has stories in the catalogue under "Patterns", in both themes,
and tests beside it.

## Page furniture

What a padded page is assembled from.

| File | What it gives |
| --- | --- |
| [`page-header.tsx`](page-header.tsx) | `PageHeader`: the page's `h1`, with an optional status, description, row of facts and actions. Every padded page starts with one |
| [`section.tsx`](section.tsx) | `Section`: a titled group. The title sits on the page and the content in a box; `flush` is for a table that fills the box |
| [`stat.tsx`](stat.tsx) | `StatStrip`, `Stat` and `Sparkline`: the figures at the top of a page, side by side |

Things to know when using them:

- **A page's heading is a title, an identifier, or both.** The identifier is a
  name somebody typed (a branch, a job) and is in the monospace face:
  `title="checkout" identifier="preview-eu"` reads "checkout / preview-eu".
- **`meta` on `PageHeader` leaves out a fact whose value is `null` or
  `undefined`**, so a page can list every fact it might have.
- **A `Stat` goes inside a `StatStrip`.** Together they are a list of labels
  and values (`dl`, `dt`, `dd`), which is how a screen reader reads them.
- **The columns of a `StatStrip` follow its own width**, not the window's. It
  is four wide (or three) where it has the room and two wide where it has not,
  such as beside an open panel.
- **A `Section` is a region named by its title.** Stack sections with
  `grid gap-7`.

Differences from the prototype:

- `PageHeader` takes `status`, `meta` and `identifier`. The prototype's own
  header had none of them, so five detail pages built their header by hand.
- `Stat` takes `href`. The value is then a link whose target is the whole stat.
- `StatStrip` is new. The prototype wrote the grid out in 13 files with three
  different gaps, and sized it by the window. A value too wide for its column
  ran into the next stat; now the sparkline moves under the value and the
  value breaks.
- A `Sparkline` with fewer than two points draws nothing. The prototype's
  divided by zero.
