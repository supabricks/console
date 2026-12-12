# Browser tests

Three kinds of test run in Chrome through Playwright: page tests of the
console, every story under the console's policy, and the component catalogue.

## Page tests

`npm run test:pages` builds the console into `build/pages`, serves it with the
[contract server](../scripts/contract-server.mjs) and runs every test in
`tests/pages` twice in Chrome: once under the local profile's rules and once
under the governed profile's.

The contract server applies the platform's rules for serving the console: the
content security policy of each profile, the style nonce in the local profile
only, no query strings, no fallback to `index.html`. It has no API and no
sign-in, so a page under test brings its own data.

### Writing a test

Import `test` and `expect` from [`pages/fixtures.ts`](pages/fixtures.ts), not
from `@playwright/test`, and open `consoleUrl`:

```ts
import { expect, test } from "./fixtures.ts";

test("the console starts", async ({ page, consoleUrl }) => {
  await page.goto(consoleUrl);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
```

`profile` is `"local"` or `"governed"` for a test that differs between them.

### What every test checks

The fixtures watch the page and fail the test, whatever it asserts, if the
page:

- is refused something by the content security policy;
- writes an error or a warning to the browser console, or throws;
- makes a request that fails or is answered with an error;
- makes a request to another origin;
- leaves anything in `localStorage`, `sessionStorage` or a cookie.

These are what qualification against the platform fails a page for. A test that expects
one of them says so with `report.expect(/pattern/)`.

One thing is excused: the browser's own request for `/favicon.ico`, which the
console does not have yet.

## Stories under the policy

Storybook's own interface cannot run under the console's content security
policy, so a story that passes in the catalogue says nothing about the policy.
`npm run test:stories` closes that gap. It builds
[`.storybook/policy`](../.storybook/policy/main.tsx), a plain page that renders
any story by its id, with the console's build configuration into
`build/stories`, serves it with the contract server and, under each profile's
rules:

- renders and plays every story, with the fixtures of the page tests watching,
  so everything in [What every test checks](#what-every-test-checks) applies
  to every component;
- fails a story that leaves a `<style>` element in the page;
- checks in [`stories/overlays.spec.ts`](stories/overlays.spec.ts) that the
  replacements still do their job: an open dialog, sheet or menu locks the
  page's scrolling and releases it, an open select hides its list's scrollbar,
  a popover and a submenu are placed beside what opened them, the search
  dialog names its highlighted option and returns focus, and a toast has the
  look of the stylesheet the build includes for it;
- checks in [`stories/sidebar.spec.ts`](stories/sidebar.spec.ts) that the
  sidebar collapses to its icons and the page takes the room, and that in a
  narrow window it is a sheet which one Escape closes. The catalogue has one
  window size, so the narrow sidebar is checked here and has no screenshot;
- checks in [`stories/patterns.spec.ts`](stories/patterns.spec.ts) what of
  the patterns depends on layout: no story under "Patterns" makes a page 390
  pixels wide scroll sideways, a stat strip is four wide or two wide by its
  own width and a long value stays in its column, and a row of tabs that does
  not fit scrolls to its current tab;
- checks in [`stories/data.spec.ts`](stories/data.spec.ts) what of the
  patterns that show data depends on layout and scrolling: a grid's header
  stays while its rows scroll, the arrow keys scroll by the row and never put
  the cell they are on under the header, and moving through a thousand rows
  renders only the rows that changed; selecting text in a table row that
  opens does not open it, and neither does an item of its menu; a table too
  wide for a narrow page scrolls inside its box, and its toolbar wraps;
  the values of a key-value list start in one column and wrap inside it; a
  timeline's line runs from each mark to the next and stops at the last;
  a tree's rows step in by their level, the whole row is the target, and a
  long name and what follows it are both cut short inside the row; a flow
  runs in one line where there is room and from top to bottom where there
  is not, with each edge's line between its two nodes; a page of data
  keeps its parts in their places wide and narrow; a workbench holds a
  tree, an editor and a grid, each scrolling for itself;
- checks in [`stories/forms.spec.ts`](stories/forms.spec.ts) the forms: a
  field's label goes to its control and fields side by side start on one
  line; the save button of a setting is level with its control and Enter in
  the field saves; a name's error waits until the field is left; a radio
  card is chosen by a click anywhere on it and by the arrow keys, and cards
  in a row are one height; a toggle card keeps its switch at its corner; a
  segmented control shortens its words where there is no room; a key-value
  editor keeps each row on one line and focus where the work is; a
  multi-select keeps its width and its menu stays open under the keys; a
  dropzone takes a file that is dropped or chosen and refuses one in words;
  the bar of pending changes takes no room until there is one, stays in
  view on a long page and does not cover the page's last line;
- checks in [`stories/dialogs.spec.ts`](stories/dialogs.spec.ts) the
  dialogs: a destructive confirmation starts on Cancel, is not answered by
  a click outside and gives focus back; one that is waiting cannot be
  closed; its buttons are side by side with the action last, and stacked
  with it first when narrow or when their words are long; a delete starts
  in its field and waits for the name; the destructive button in a dialog
  can be read in both themes, at rest and under the pointer; a review
  dialog has room for its changes in columns, and a long plan scrolls
  inside it with the buttons in reach; a secret shown once is whole, takes
  focus to its copy button and is not closed by accident; a secret being
  typed is covered until it is asked for, and showing it does not send it;
  what is said of one thing is one toast, a failure can be sent away, and a
  toast fits a narrow window; a form in a dialog is kept from a stray click
  once something is typed, and is never taller than the window, with focus
  starting in its first field; sentences taller than the window are a stop
  for the keyboard after Cancel; a question with nothing in its body has no
  gap under its buttons; a proving
  page's dialog gives the cursor to a wrong name, and a right one closes it
  and is followed by a toast;
- checks in [`stories/editor.spec.ts`](stories/editor.spec.ts) the code
  editor with real typing: its rules arrive in a stylesheet made by script
  and no `<style>` element is added, what is typed is highlighted in the
  tokens' colours, Tab indents and Escape then Tab leaves, and a name offered
  for the word being typed can be taken with Enter;
- checks in [`stories/charts.spec.ts`](stories/charts.spec.ts) the chart
  and the meters: the chart is drawn without a `<style>` element, its axis
  has round marks and none is cut off, the axis is measured again when the
  page's font arrives after the chart is drawn, the pointer reads out every series
  at a moment and the arrow keys do the same, it fits a narrow page; a
  stacked bar's parts are as wide as their share with a gap between them,
  and a meter's mark is where its value is;
- checks in [`stories/copy.spec.ts`](stories/copy.spec.ts) the copy
  controls with the browser's own clipboard: a covered secret is not in the
  page and the copy is the whole value all the same, a long value is cut
  short on one line, and long code wraps on a narrow page with room for its
  buttons;
- checks in [`stories/ids.spec.ts`](stories/ids.spec.ts) that the page lists
  the same stories as the catalogue, under the same ids, so none is missed.

A new story is covered without any change here.

## Component catalogue

The catalogue shows every component of the console with its variants and
states. A story sits beside its component as `name.stories.tsx`;
`npm run catalogue` opens the catalogue at `http://localhost:6006`, with a
switch for the theme in its toolbar.

`npm run test:catalogue` builds the catalogue into `build/catalogue` and, for
every story in each theme:

- compares a screenshot with the one in
  [`catalogue/screenshots`](catalogue/screenshots), named
  `<story>-<theme>.png`;
- runs an automated accessibility check (axe) on the story and on what it
  opened beside itself, such as a dialog.

A story with a `play` function is checked after it has played. The rules about
a whole page (one main landmark, a level-one heading, content inside
landmarks) are left out, because a story is a component. A story can leave out
one more rule with `parameters: { a11y: { skip: ["rule-id"] } }` and a comment
that says why.

Screenshots differ between operating systems, so they are kept for Linux only
and compared only there, which is where CI runs them. On another system the
accessibility checks still run.

To add or change a screenshot, push the change. The CI job on Linux fails on a
missing or different screenshot and keeps what it rendered in its
`catalogue-ubuntu-latest` artifact: the new files are in
`tests/catalogue/screenshots`, and `test-results` has the old, the new and the
difference side by side. Look at them, then commit the new files.

## Other tests

- Unit and component tests sit beside the code in `src` and run with
  `npm run test:unit`. See [`src/test`](../src/test/README.md).
- Nothing here runs the console against a real `supabricks` binary yet. That
  comes with the first page that reads data.
