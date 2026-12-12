# Browser tests

Two kinds of test run in Chrome through Playwright: page tests of the
console, and the component catalogue.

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
- runs an automated accessibility check (axe) on the story.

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
