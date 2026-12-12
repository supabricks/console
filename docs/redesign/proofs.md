# Phase 0 proofs

[Redesign home](README.md) · [Implementation plan](implementation-plan.md#phase-0-decisions-and-proofs)

Results of the proofs in phase 0 of the plan. Each section says what was run,
what happened, and what it means for the build.

| Step | Status |
| --- | --- |
| 0.1 Policy and asset check | **Done**, both profiles |
| 0.2 Fixes for 0.1 | **Done**. No violation in either profile, and no nonce needed |
| 0.3 Routing with the launch link | **Done** |
| 0.4 `/api/v1` from the browser | **Done** for the local profile. The governed relay is proved in 0.9 |
| 0.5 Development loop | **Done**. Hot reload against a real binary in both profiles. Governed, signed in: see 0.9 |
| 0.6 JupyterLab inside the new shell | **Done**, both profiles and both themes, with no nonce. The cell run used replayed kernel messages, not a live kernel |
| 0.7 Two apps in one build | **Done** in three variants (before cutover 1, cutover 1, after cutover 2). The current console's own test suites were not run on the combined build |
| 0.8 Build limits | **Done**. 86 of 256 files at cutover 1, with a script that checks a build. One intermittent test timeout is recorded; 0.9 finds a cause for the governed page |
| 0.9 Governed sign-in and the relay | **Done** with a real provider (Keycloak): 39 checks. Not part of the plan's original list. Sessions last five minutes by default and are not renewed; the governed console can leave a request unanswered just after it starts |

## 0.1 Policy and asset check

*Run 2026-12-10 against a platform binary built from `main` of 2026-10-13.*

### What was run

1. The prototype was built unchanged, with one option: `vite build --base=/`.
2. A manifest (`console.json`) was written for the output and the output was
   put where a source-built `supabricks` binary reads console assets.
3. The binary served it in both profiles from a scratch data directory:
   `supabricks console --no-open` (local) and
   `supabricks console --governed` (governed; the page is served before
   sign-in, so no identity provider was needed).
4. [`proofs/csp-probe.mjs`](proofs/csp-probe.mjs) loaded all 68 routes in
   headless Chrome in each profile. On every route it reloaded the page, opened
   the command palette, and opened the first select, menu, dialog, tooltip, row
   sheet and copy button it found. It recorded every
   `securitypolicyviolation` event, console error, failed request and request
   to another origin.

To repeat it: [`proofs/serve.sh`](proofs/serve.sh) `start` takes a built
`dist/` and serves it from the binary in both profiles; run the probe against
each address (`BASE=<address> node csp-probe.mjs routes.json out`, adding
`ENTRY=/auth/v1/console` for the governed one); `serve.sh stop` restores the
platform's own console build.

### Result

**The asset loader accepted the build, the whole prototype renders under the
real policy, and four things violate it.** The four are the same in both
profiles, because the unchanged prototype never uses the style nonce.

What passed:

| Check | Result |
| --- | --- |
| Asset types | 13 files, all allowed: 1 `.html`, 1 `.js`, 1 `.css`, 2 `.svg`, 8 `.woff2`. 1.8 MB. No source maps, no other font formats |
| Page load | All 68 routes render in both profiles, at `/` and at `/auth/v1/console`, including after a reload on a deep hash route |
| Requests | None failed. None left the origin |
| Scripts | No `script-src` violation. `next-themes` is imported by `ui/sonner.tsx` but its provider is never mounted, so its inline script is never written |
| React `style` props | No `style-src-attr` violation with up to 52 styled elements on a page. Styles set by React, Radix positioning and Recharts go through the CSS object model and are allowed. This was an untested assumption in the plan; it holds |
| Recharts | Charts draw and the hover tooltip appears and positions itself |
| Radix overlays | Dialogs, sheets, dropdown menus, selects, tooltips and the command palette open and close |
| Self-hosted fonts | Hanken Grotesk and JetBrains Mono load from `.woff2` files |
| Nonce | The local page carries a 64-character nonce in `<meta name="supabricks-style-nonce">`. The governed page carries none, as expected |

What failed (446 violations per profile over the run; every one also writes a
console error, which the qualification suite treats as a failure):

| # | Violation | Source | When | Visible effect |
| --- | --- | --- | --- | --- |
| 1 | `font-src`: a font loaded from a `data:` URL | Vite inlines files under 4 KB. Two font subsets are that small (the Cyrillic Extended subsets of both fonts) and end up inside the stylesheet as `data:` URLs | Every page load | None for Latin text. Those two subsets never load |
| 2 | `style-src-elem`: inline `<style>` | `sonner` inserts its stylesheet into `<head>` when the module is imported. It has no nonce option | Every page load | **Toasts are unstyled.** The toast renders as a full-width static block below the bottom of the page instead of a card in the corner. In practice toasts are invisible |
| 3 | `style-src-elem`: inline `<style>` | `react-remove-scroll`, used by every Radix dialog, sheet, menu and select. It inserts a `<style>` to lock page scrolling while an overlay is open. It reads a nonce through `get-nonce`, which the prototype never sets | Each time an overlay opens | The overlay works. The page behind it is not scroll-locked (`body` stays `overflow: visible`) |
| 4 | `style-src-elem`: inline `<style>` | Radix `Select` renders a `<style>` element that hides the scrollbar of its list. It takes a `nonce` prop on `Select.Viewport`, which the prototype does not pass | Each time a select opens | The select works. A long list would show a native scrollbar |

### What it means

- **The stack is viable.** Nothing structural is blocked: Tailwind's static
  stylesheet, Radix, Recharts, lucide, cmdk and hash routing all work under the
  real policy in both profiles. D4 (adopt the prototype's stack) can be
  answered yes, subject to the three fixes below.
- **Every page load violates the policy today** (rows 1 and 2), so the
  unchanged stack would fail qualification on its first check.
- **The governed profile is the hard half**, as expected. Locally, rows 3 and 4
  are fixed by passing the nonce. The governed page has no nonce, so the same
  two insertions are blocked whatever the console does.

### Candidate fixes considered

| # | Fix | Works in governed? |
| --- | --- | --- |
| 1 | `build.assetsInlineLimit: 0`, so every font is a `.woff2` file. Costs two more files. Add a build check that the stylesheet contains no `data:font` | Yes |
| 2 | Ship `sonner/dist/styles.css` in the static stylesheet and stop the runtime insertion at build time (strip the call, or alias the module to a copy without it). Alternative: replace sonner with a toast built on a Radix primitive | Yes, if the insertion is removed and not merely duplicated |
| 3 | Local: call `setNonce` from `get-nonce` at startup with the meta tag's value. Governed: put the scroll-lock rule in the static stylesheet and stop `react-remove-scroll-bar` from inserting its own | Only with the second half |
| 4 | Local: pass `nonce` to `Select.Viewport` (and to `ScrollArea`, which has the same pattern and is not used by the prototype yet). Governed: put the rule in the static stylesheet; Radix has no switch to stop the insertion | **No**, not without patching Radix |

Rows 3 and 4 are why a style nonce on the governed page is worth asking the
platform for. With one, both are fixed the same way in both profiles and no
library is patched. Without one, the console must carry build-time patches to
two libraries, re-checked at every upgrade. The local server already generates
a nonce and rewrites `<head>`; the governed server serves `index.html`
unchanged. This ask is already listed in
[backend integration](backend-integration.md#backend-work-the-console-is-waiting-for);
0.1 turns it from a precaution into the preferred fix.

Row 2 needs a console-side fix in either case.

Step 0.2 found a better fix for rows 3 and 4 than either of these; see below.

### Limits of this proof

- The probe opens the first overlay of each kind on each route, not every
  dialog in the prototype. Overlays share their primitives, so a new kind of
  violation is unlikely, and unproven.
- Primitives the prototype never renders (`scroll-area`, `collapsible`,
  `breadcrumb`, `card`) were not exercised.
- CodeMirror and the JupyterLab notebook are not in the prototype. Both insert
  styles at run time; they are step 0.6.
- The prototype does not exchange the launch token, so no API call was made.
  Routing with the launch link is step 0.3 and the API is step 0.4.
- Chrome only, as in the existing qualification suite.

## 0.2 Fixes for 0.1

*Run 2026-12-10. Code on branch `spike/phase0-proofs`, in `prototype/`.*

### Result

**The fixed build loads with no violation in either profile**: 0 policy
violations, 0 console errors, 0 failed requests and 0 external requests over
the same 68 routes and the same overlay probes, served by the real binary. The
governed run passes **without a style nonce**, so the request to the platform
for one is not needed for this stack.

| Check | Before | After (both profiles) |
| --- | --- | --- |
| Violations over the run | 446 | 0 |
| `<style>` elements in the page | 1 (sonner) plus one per open overlay | 0 |
| Toast | Unstyled block below the page | Card in the bottom-right corner |
| Page behind an open overlay | Scrolls | Scroll-locked (`overflow: hidden`) |
| Files in `dist/` | 13 | 15 (two more `.woff2`) |

### The fixes

| # | Problem | Fix | Where |
| --- | --- | --- | --- |
| 1 | Two font subsets inlined as `data:` URLs | `build.assetsInlineLimit: 0` | `vite.config.ts` |
| 2 | `sonner` inserts its stylesheet at import | Import `sonner/dist/styles.css` in the static stylesheet, and strip the one `__insertCSS(...)` call from sonner's module at build time | `index.css`, `csp-patches.ts` |
| 3 | `react-remove-scroll` inserts a `<style>` for the scroll lock | Alias `react-style-singleton`, the 60-line package it uses to insert styles, to a replacement with the same three exports that builds a **constructable stylesheet** (`new CSSStyleSheet()`, `document.adoptedStyleSheets`) instead of a `<style>` element | `src/csp/style-singleton.ts`, `vite.config.ts` |
| 4 | Radix `Select` (and `ScrollArea`) render a `<style>` element | Put the same two rules in the static stylesheet, and replace the `<style>` element with `null` in the two Radix modules at build time | `index.css`, `csp-patches.ts` |

Also: `next-themes` is no longer imported (it was used only to read a theme
for the toaster) and should be dropped from the dependencies.

The finding that matters beyond these four: **a constructable stylesheet is
not subject to `style-src`.** It is built through the CSS object model, like a
React `style` prop. That gives any library that must create styles at run time
a route that works in the governed profile, with dynamic values (fix 3 keeps
the library's computed scrollbar gap). It is a lead for step 0.6: CodeMirror
inserts a `<style>` element when mounted in the document and needs a nonce for
it, but uses a constructable stylesheet when mounted inside a shadow root.

### What the fixes cost

- **Three build-time patches** to two dependencies (one in sonner, two in
  Radix). Each is a regular expression that must match exactly once, or the
  build fails with the name of the patch. A dependency upgrade that changes
  the code is caught at build time, not in the browser.
- **One aliased package** (`react-style-singleton`), replaced by 50 lines.
  An upgrade that changes its three exports would need the replacement
  updated; the probe would catch a miss.
- The patches run in the production build. The dev server pre-bundles
  dependencies and skips them, which is harmless: there is no policy in
  development, and the inserted rules equal the static ones.
- The alternatives remain open and are simpler to maintain if these patches
  become a burden: build the toast on a Radix primitive instead of sonner
  (removes patch 2), and a nonce on the governed page plus the `nonce` props
  (removes patch 4 and the alias).

### What it settles

- **D4: yes.** The prototype's stack can be adopted. Tailwind, Radix, Recharts,
  lucide, cmdk, sonner and hash routing run clean under the real policy in
  both profiles.
- **One library for both profiles.** The same build, with no profile-specific
  code path and no use of the nonce, is clean in both. The plan's fallback of
  replacing primitives before the governed phase is not needed.
- The checks to carry into phase 1: `dist/` contains no `data:font`; the three
  patches each applied once; the probe (or its successor in the contract
  server tests) reports no violation.

### Limits

- Chrome only. Constructable stylesheets are supported in current Firefox and
  Safari; that they are also exempt from `style-src` there is expected and
  not tested.
- The limits of 0.1 still apply: first overlay of each kind per route; no
  CodeMirror or JupyterLab; no API call.
- Three probe steps found nothing to do on a few routes and are not failures:
  the command palette on Sign in (there is no shell), a row sheet on Jobs and
  Alerts, and a toast on two routes whose first "Copy" button does not raise
  one.

## 0.3 Routing with the launch link

*Run 2026-12-10. Client in `prototype/src/spike/client.ts` on branch
`spike/phase0-proofs`; checks in [`proofs/api-probe.mjs`](proofs/api-probe.mjs).*

### Result

**Hash routing and the launch link work together.** All ten checks pass
against the real binary.

| Check | Result |
| --- | --- |
| A launch link opens a session | Token exchanged by `POST /api/session`; the router then starts on its default route |
| The token leaves the address bar | Removed with `history.replaceState` as the first module loads, before the router exists |
| No history entry holds the token | Going back to the earliest entry shows the clean address |
| Back and forward | Move between hash routes as expected |
| Reload on a deep route | Same route, same session (`GET /api/session` re-reads the CSRF token under the cookie) |
| A used launch link | Refused with `401`; the page still starts, signed out, with the token removed |
| No token in any request URL | It travels only in the body of the exchange |
| Governed: deep route and reload at `/auth/v1/console#/sync` | Works; `/auth/v1/context` answers signed out |

### One thing the first attempt got wrong

A launch link opened in a tab **that already shows the console** changes only
the fragment, so the page does not reload. The first version of the client
read the token only at load: the token stayed in the address bar and in
history, unconsumed, and the router showed an unknown route.

The client now also listens for `hashchange`, registered before the router's
listener. It removes the token, puts the person's route back, stops the event
so the router never sees it, and exchanges the token, which renews the
session. The check for this passes. It belongs in the real client and in the
shell tests (step 4.7).

### What it means

- Hash routing is confirmed as the routing model (the server has no fallback
  to `index.html` and refuses query strings).
- The order at start is fixed: take the token, open the session, then mount
  the router. It needs top-level `await` in the entry module, which the build
  accepts.
- The existing assertion "the URL is exactly the origin" becomes "the URL
  carries no launch token": after launch the address is `<origin>/#/overview`.

## 0.4 `/api/v1` from the browser

*Run 2026-12-10, same client and probe. Local profile.*

### Result

**A client of about 130 lines does everything the plan asked for**: session,
CSRF, reads, changes with `Idempotency-Key` and `If-Match`, a `202` operation
polled to its end, and recovery from a lost reply. All 21 checks pass.

| Convention | What the browser saw |
| --- | --- |
| Session and CSRF | The token from `/api/session` is accepted as `X-CSRF-Token`. A change without it is `403 not_permitted`. `/api/v1` does not need the `X-Supabricks-Console` header the older routes require |
| Version | `GET /server/version` returns `{api_version: "v1", profile: "local", version, schema_version}` |
| Long work | `POST P/databases` returns `202` with an `Operation` (`database.create`, `pending`). Polling `GET P/operations/{id}` reached `succeeded` in three polls; each reply carried `Retry-After: 1` |
| Idempotency | The same key and request returns the same operation. The same key with a different request is `409 idempotency_key_reused`. A delete without a key is `400 invalid_request` |
| Lost reply | The request reached the server and the page was denied the answer. The client asked `GET P/operations?idempotency_key=<key>`, found the operation and followed it to `succeeded`. One database was created, not two |
| Concurrency | A read returns `ETag: "1"`. A rename with `If-Match` returns `200` and `ETag: "2"`. The old tag is then `412 revision_mismatch`. A delete without `If-Match` is `428 precondition_required` |
| Delete | `DELETE D?confirm=<name>` with key and tag runs as an operation; the database then answers `404 not_found` |
| Errors | `application/problem+json` with `type`, `title`, `status`, `code`, `detail` |
| Paging | `limit=1` returns one item and a `next_cursor`; the cursor returns the next, different item |
| Query strings | Accepted under `/api/v1`; `403` on `/api/overview?x=1` |
| Policy | No content security violation during the run |

### Findings that change the design

1. **One project's console can work on every project through `/api/v1`.**
   From the console launched for one project, the probe created a second
   project, created a database in it, ran a statement on it (`select 41 + 1`
   returned `42`) and listed its tables. The plan assumed that switching
   project means opening that project's own console server on another origin
   (`project.reopen`, at most four open). For everything `/api/v1` covers,
   **the project switcher can be a route change**. The older routes
   (notebooks, catalog, project definition and packages) are still bound to
   the project the console was launched for, so those sections still need the
   reopen step until they have `/api/v1` routes.
2. **The session's project ID is not the API's project ID.** `/api/session`
   returns the source ID as a UUID; `/api/v1` addresses the project as
   `prj_<hex>` and carries the source as `source_id: src_<same hex>`. The
   client finds the launched project by matching the two.
   *Since corrected:* the source says the session's ID is the runtime
   project's and `source_id` the definition's, which need not be the same,
   and that `prj_<hex>` is the deployment's ID from `/api/overview`. The
   client built in phase 3 uses that. See
   [identifiers](backend-integration.md#identifiers-and-addresses).
3. **A new project already has a database called `main`.** Creating one with
   that name answers `409 name_taken`. First run should not offer to create
   it.
4. **A statement is not an operation.** `POST P/statements` answers `201`
   with the statement, which is polled at its own address.
   [`useOperation`](components.md#useoperation) needs its second family as
   planned.
5. **A failed operation carries its cause as JSON inside a string.** The
   operation's `error.detail` was the text
   `{"code": "...", "message": "...", "retryable": false, "step": "start_compute"}`.
   The client has to parse it to show a usable message and the failing step.
   Worth raising with the platform as a small fix: put those fields on the
   problem object.
6. **A failed create leaves the database listed as `provisioning`.** The
   interface needs a state for "creation failed" that is read from the
   operation, since the database's own state does not say so.

Findings 5 and 6 came from a mistake in the test setup, not from the product:
the first run used a data directory whose path was too long for PostgreSQL's
socket files, so every compute start failed. `serve.sh` now takes a short
`DATA` directory.

### Not done: the governed relay

In the governed profile the page reaches `/api/v1` through the `api` command
on `/auth/v1/control`, which needs a signed-in session, and signing in needs
an OpenID Connect provider. The platform's own governed test starts a pinned
Keycloak container for this. The spike client has the `control` function and
the probe confirms the signed-out behaviour (`401` with the fixed sentence).
The signed-in relay is best proved when the governed test setup is first
brought up, which the plan needs anyway before phase 6.

**Done since:** [proof 0.9](#09-governed-sign-in-and-the-relay) brings up
the provider and proves the relay.

### What it settles

- **D3: yes.** `/api/v1` is usable from the browser today with one small
  client, and its conventions (`202` operations, keys, tags, problems) behave
  as specified.
- The lost-reply rule in the plan is practical: ask by key first, and resend
  with the same key only if nothing is recorded.
- Session and API bootstrap for the local profile is: take the token, `POST`
  or `GET /api/session`, `GET /api/v1/projects` and match `source_id`.

## 0.5 Development loop

*Run 2026-12-10 on the spike branch, against the same platform binary.*

The spike has a Vite plugin, `prototype/dev-backend.ts` (113 lines, used only
by `vite dev`). It forwards `/api` and `/auth/v1` to a running `supabricks`
binary. [`proofs/dev-probe.mjs`](proofs/dev-probe.mjs) ran against two dev
servers, one per profile, and against the binary directly for comparison.

```
SUPABRICKS_BIN=<binary> SUPABRICKS_PROJECT=<project dir> npm run dev
# then open http://127.0.0.1:<dev port>/__launch
```

### Result

19 checks, all pass.

| Check | Result |
| --- | --- |
| `/__launch` on the dev server | Runs `supabricks console --no-open`, redirects to `/#launch=<token>`; the page signs in and the token leaves the address |
| The page | The unbundled dev build (80 source modules), not the binary's own console |
| Reload | Keeps the session |
| `GET /api/v1/projects` | `200` |
| A write through `/api/v1` | A database was created: accepted as an operation, polled, `succeeded` |
| A write to the older API (`POST /api/notebooks/contents`) | `200` |
| WebSocket upgrade under `/api` | Passes the origin check and reaches the next one (`404`, no such kernel) |
| An edit to a source file | Appears without a page load; the session and page state stay |
| Governed, signed out | `/auth/v1/context` answers; a command gets the session's `401`, not the origin refusal |
| The runtime restarts and the console server moves to another port | `/__launch` finds the new port; the dev server is not restarted |
| Console errors, requests outside the dev server | None |

### What has to be rewritten

The binary was also sent the browser's headers unchanged, to see what it
refuses.

| Header | The binary's rule | What the dev page sends | Forwarder |
| --- | --- | --- | --- |
| `Host` | Must be its own `127.0.0.1:<port>`; otherwise `403 Unexpected console host or URL` | The dev server's | **Rewritten** |
| `Origin` | If present, must be its own; required on every write and on the WebSocket; otherwise `403 Cross-origin console requests are refused` | The dev server's, on `POST` and on WebSocket | **Rewritten when present** |
| `Sec-Fetch-Site` | Must be `same-origin` or `none` | `same-origin`, because the page calls its own origin | Left alone |
| `Cookie` | Session cookie with `HttpOnly`, `SameSite=Strict` and no `Domain` | Sent to the dev server, because cookies ignore the port | Passed through |

The plan expected three headers to need rewriting. Two do.

### How the forwarder works

- **It is its own small forwarder, not Vite's `server.proxy`**, because the
  target changes: each start of the runtime puts the console server on a new
  port. The port is read from `supabricks console --no-open` when it is
  unknown, and again after a connection fails.
- **`/__launch` is the way in.** It asks the binary for a fresh single-use
  link and redirects to the same fragment on the dev server. It is also the
  way back in after the session ends or the runtime restarts.
- **Failures look like API problems.** When the binary is not reachable the
  forwarder answers `502` with a problem document, so the page's own error
  handling shows it.
- **The profile is told to the page.** In the binary the governed page lives
  under `/auth/v1/` and the page reads its profile from the path. On the dev
  server both are at `/`, so the plugin sets `import.meta.env.VITE_PROFILE`
  when `SUPABRICKS_GOVERNED` names a governed server.

### Limits

- **The dev page has no content security policy**, and the build-time patches
  from proofs 0.2 and 0.6 do not run in it. A violation can only be found in a
  built console, served by the binary (`serve.sh` and the probes) or by the
  contract server of plan step 1.6. The dev loop is for building pages, not
  for checking the policy.
- **Governed sign-in was not run**, for the same reason as in 0.4: it needs an
  identity provider. One thing to expect: the provider sends the browser back
  to the binary's own address, not to the dev server. The governed cookie has
  no `Domain` either, so the dev page on another port should then be signed
  in. That is not proved.
  **Done since:** [proof 0.9](#09-governed-sign-in-and-the-relay) proves
  both, and finds that the route is lost on the way.
- **No kernel**, so the WebSocket was proved only as far as the handshake's
  checks.
- **The session is shared across ports.** The dev page and the binary's own
  console for the same project use the same cookie. Signing out in one signs
  out the other.
- The binary was the source build with analytics off. Pointing
  `SUPABRICKS_BIN` at an installed release was not tried.

### What it settles

- Pages can be built against real data with hot reload. The fixture transport
  stays for the component catalogue and for tests, and is not the only way to
  develop.
- The plugin moves into the new app in phase 1 as it is.

## 0.6 JupyterLab inside the new shell

*Run 2026-12-10 on the spike branch, against the same platform binary.*

The notebook editor of the current console (`src/notebooks/editor.ts`, the
JupyterLab `Notebook` widget) was copied into the spike and mounted in a page
of the new design, inside the shell, at the exact package versions the
current console pins. [`proofs/notebook-probe.mjs`](proofs/notebook-probe.mjs)
ran it under the real policy in four combinations: local and governed, light
and dark.

![The notebook in the new shell, light theme](proofs/notebook-light.png)

![The notebook in the new shell, dark theme](proofs/notebook-dark.png)

### Result

68 checks, 17 in each combination, all pass.

| Check | Result |
| --- | --- |
| Content security violations, console errors, requests leaving the origin | None |
| `<style>` elements in the page | **None.** The nonce the local page offers is not used |
| Notebook background and text colour | Equal to the page's, in both themes |
| Code editor | Console code font, whitespace kept, five syntax colours taken from the tokens |
| Markdown cell | Headings, list, table, link, quote and code block keep JupyterLab's typography |
| HTML output | Table shown; the script did not run; the `style` attribute and the remote image address were removed |
| Image output, error output with terminal colours | Rendered |
| Typing in a cell | Reaches the notebook model |
| Run cell | Outputs and the execution state appear. **Kernel messages were replayed**, see the limits |
| Add a cell; open a select from the shell above the notebook | Work |
| Rest of the console after the notebook has loaded | Computed styles of about 520 elements on Overview are unchanged |

### How the notebook gets its styles without a nonce

The notebook has three sources of styles. Two of them create styles at run
time, and the current console gives both the page's nonce.

| Source | Current console | Spike |
| --- | --- | --- |
| JupyterLab's stylesheets | Static CSS | The same, in a chunk that loads with the notebook (213 KB) |
| typestyle (JupyterLab's icons and widgets) | A `<style nonce>` element registered as its target | A target object that forwards the text to a constructable stylesheet: under 20 lines, no patch (`src/spike/notebook/styles.ts`) |
| CodeMirror (`style-mod`) | `EditorView.cspNonce` on a `<style>` element | One more build-time patch: the condition that picks a constructable stylesheet only inside a shadow root is widened to the document. 123 rules arrive that way |

So the governed profile needs **no nonce for the notebook either**. The total
for the whole console is four build-time patches, one aliased package and the
typestyle target.

One difference to watch: CodeMirror used to insert its `<style>` element
first in `<head>`, so page CSS of equal weight won. A constructable stylesheet
is applied after every stylesheet of the document, so now CodeMirror wins
those ties. Nothing visible changed in this proof.

### Dark theme

No second JupyterLab theme is needed. JupyterLab reads colours and fonts from
`--jp-*` custom properties. `notebook.css` in the spike points about 60 of
them at the console's tokens on the notebook's container, and the notebook
follows the theme switch with everything else.

Two things to finish when the page is built:

- JupyterLab defines 603 such properties. The 60 cover what the embedded
  notebook shows today. Terminal colours in error output still have the light
  theme's values; they are readable on the dark background.
- The mapping sits on the notebook's container. Anything JupyterLab attaches
  to `<body>` (menus, the completer, dialogs) is outside it and would keep the
  light values. None of these is used by the current embed. Putting the
  mapping on the root element instead removes the question.

### Collisions between the two stylesheets

[`proofs/notebook-scope.mjs`](proofs/notebook-scope.mjs) inspected the loaded
stylesheets.

**JupyterLab's styles do not reach the console.** Of its 1,131 rules, every
selector carries a `jp-`, `lm-` or `cm-` class. There is no bare `body`,
`button`, `a` or heading rule. Its custom properties are all prefixed `--jp-`.
No wrapper or rewriting of selectors is needed. Two of its three animations
have generic names (`fadeIn`, `load3`); the console must not define animations
with those names.

**The console's base styles do reach into the notebook**, without breaking
it:

| Base style | Effect inside the notebook |
| --- | --- |
| `box-sizing: border-box` on everything | 35 kinds of element change sizing; heights move by 1 to 5 px |
| Default border style and colour | No visible border appears, since widths stay zero |
| Font and line height on `body` | Chrome of the notebook takes the console font, which is wanted |
| `img` as a block, `pre` without margins, the button reset | Image outputs and the "add cell" footer change slightly |

Rendered Markdown and HTML output are not affected by the heading and list
resets, because JupyterLab sets those itself under `.jp-RenderedHTMLCommon`.

**One rule for restyling.** Tailwind 4 puts all its rules in cascade layers,
and JupyterLab's stylesheet is not layered. A rule outside any layer beats
every layered rule, whatever the selectors. So a utility class on a JupyterLab
element loses to JupyterLab's own rule. Restyle the notebook through the
`--jp-*` properties first, and through plain CSS under the notebook's
container where a property does not exist.

### Three faults found in the current embed

None is caused by the new shell. All three are fixed in the spike.

1. **JupyterLab's editor theme is never applied.** The current code asks for
   the default editor extensions without a theme registry, so the theme that
   sets the font, cursor, selection and syntax colours is left out. The code
   font falls back to the browser's `monospace`. Passing
   `{ themes: new EditorThemeRegistry() }` fixes it and is what makes the
   editor follow the tokens.
2. **A new notebook has no syntax colouring.** The widget takes the language
   from `metadata.language_info`. `newDocument()` sets only `kernelspec`, and
   nothing in the console sets `language_info`, so code cells are treated as
   plain text unless an imported file carries it.
3. **Disposal order.** Lumino refuses to detach a widget whose host is no
   longer in the document. With the widget disposed in an effect cleanup,
   leaving the page threw `Widget is not attached` and took the whole
   interface down. It must be disposed in a layout effect cleanup, which runs
   while the host is still attached. The current console avoids this only
   because it hides views instead of unmounting them.

### What the build looks like with JupyterLab in it

| Measure | Value | Limit |
| --- | --- | --- |
| Files | 138 | 256 |
| Total size | 5.3 MiB | 20 MiB |
| Notebook chunk | 1.67 MB of script (446 KB compressed) and 213 KB of CSS, fetched when the notebook route opens | 5 MiB a file |

- About 100 of the files are CodeMirror language modes that JupyterLab
  references, although only Python and Markdown are registered. The file
  count is the limit to watch in step 0.8: 138 are used before the console's
  own sections are split into chunks.
- The setting from proof 0.2 that stopped all inlining turned JupyterLab's
  126 small icons into 126 files and took the build to 264 files, over the
  limit. It now applies to fonts only. Images may be inlined, since
  `img-src` allows `data:`.
- The build warns about a direct `eval` in `@jupyterlab/coreutils`. It is in
  a branch that runs only under Node. The browser never reached it; no script
  violation was recorded.

### Limits

- **No live kernel.** The binary used for the proofs runs with analytics
  disabled, so there was no kernel to connect to. "Run cell" called the
  editor's own `run()` with a stand-in channel that replays the messages of
  one execution (`execute_input`, `stream`, `execute_result`, the reply). That
  exercises everything this step is about: outputs, execution state, styles.
  The WebSocket channel (`src/notebooks/channel.ts`) was not copied or run. It
  has no styles and is covered by the notebook qualification suite when the
  page is ported in phase 5.
- The environment panel, save, export and the read-only state during a run
  were not exercised.
- `windowingMode: "none"`, as in the current console. Windowed rendering of
  long notebooks was not tried.

### What it settles

- **D8: keep JupyterLab.** It runs inside the new shell in both themes and
  both profiles, restyled through its own custom properties.
- **The governed style nonce is not needed for anything.** The request to the
  platform can stay unfiled.
- The risk "JupyterLab styles collide with Tailwind's reset; no dark theme"
  is closed: no scoping is needed, and the dark theme is a mapping of
  properties.

## 0.7 Two apps in one build

*Not used. The current console was archived on 2026-12-11, so no build holds
two apps. The result stands as a record.*

*Run 2026-12-10 and 11 on the spike branch, against the same platform binary.*

The current console's source was copied to `prototype/src/legacy/` in the
spike, unchanged, so that one build holds both apps. A start-up script,
`src/boot.ts`, is the build's only entry and loads one of them:

```ts
if (location.pathname.startsWith('/auth/v1/')) {
  if (__GOVERNED_IS_CURRENT__) void current()   // import('./legacy/main.tsx')
  else void fresh()                             // import('./main.tsx')
} else {
  if (__LOCAL_IS_CURRENT__) void current()
  else void fresh()
}
```

The two constants are set when the console is built, from `CONSOLE_APPS`:

| `CONSOLE_APPS` | Local profile | Governed profile | When |
| --- | --- | --- | --- |
| `current` | Current console | Current console | From the start of phase 1 until cutover 1 |
| `cutover1` | New console | Current console | From cutover 1 until cutover 2 |
| `new` | New console | New console | After cutover 2 |

[`proofs/apps-probe.mjs`](proofs/apps-probe.mjs) loaded each variant from the
real binary in both profiles and compared the pages of the current console
with the same source built on its own.

### Result

Every check passes in all three variants (10, 10 and 9 checks).

| Check | `current` | `cutover1` | `new` |
| --- | --- | --- | --- |
| App that starts, local / governed | current / current | new / current | new / new |
| Stylesheets fetched | Only the current app's | Only the started app's, in each profile | Only the new app's |
| Scripts of the other app fetched | Not in the build | None | Not in the build |
| Current console's page compared with the same source built alone | Local overview (199 elements, and 247 on a project with more databases) and governed sign-in (10 elements): no difference in structure or in 21 computed styles per element; same title and colour-scheme | Governed sign-in: no difference | Not applicable |
| Content security violations, console errors | None | None | None |
| All 68 routes, both profiles ([`csp-probe.mjs`](proofs/csp-probe.mjs)) | | | No violation |
| Launch link, session and `/api/v1` ([`api-probe.mjs`](proofs/api-probe.mjs)) | | | 31 of 31 |
| Notebook ([`notebook-probe.mjs`](proofs/notebook-probe.mjs)) | | | 68 of 68 |

### What makes it work

1. **An app that serves no profile is not in the build.** Each test in the
   start-up script is a constant, so the bundler removes the branch that
   cannot run and everything only it imports. `current` contains no Tailwind
   and none of the new app; `new` contains nothing of the current console.
2. **Each app brings its own stylesheet.** `index.html` links no stylesheet.
   Vite's loader adds the `<link>` of the chunk it imports and waits for it,
   so the page is not shown unstyled. A `<link>` to the same origin is allowed
   by the policy in both profiles.
3. **Two compiler settings in one package.** Under the new app's settings the
   current console's code has five errors (four constructor parameter
   properties, one unused variable). It is type-checked as its own project
   (`tsconfig.legacy.json`) with the settings it was written under, so it is
   not edited.
4. **What was in `index.html` moves to the start-up script.** The current
   console's title and its `color-scheme` meta are set by `current()` before
   its chunk loads. None of the console's test scripts reads either.

### Three things the first attempt got wrong

1. **The launch token waited for a download.** With the app in a second
   chunk, the token stayed in the address until that chunk arrived, and a
   reload in that moment lost it. Now the start-up script takes the token out
   of the address and sends the exchange itself, before it asks for the app
   (`src/spike/launch.ts`); the app's client picks up the same reply. The
   probe confirms the order: the exchange is request 5, the app's chunk is
   request 6. The current console is untouched; it takes the token in its own
   first statement as before.
2. **A chunk rule tied the two apps together.** Grouping the new app's
   component library into one chunk also pulled in everything it imports,
   React included, and the current console then had to fetch that chunk: its
   first page grew from 373 KB to 1,161 KB. With
   `includeDependenciesRecursively: false` the group holds only the matching
   modules, and the current console's first page is back to what it is when
   built alone (346 KB against 345 KB local, 375 KB against 373 KB governed).
   **During the cutover period, the size of the current console's first page
   should be checked on every build.**
3. **An unread reply kept a request open.** The spike client returned on a
   `401` without reading the body. The browser then counted the request as
   still running, and every test that waits for the network to go quiet timed
   out. The API layer must read or cancel the body of every reply.

### Limits

- **The current console's own test suites were not run against the combined
  build.** The comparison covers the local overview and the governed sign-in
  page. The suites need their own fixtures, and the governed ones need an
  identity provider. [Proof 0.9](#09-governed-sign-in-and-the-relay) brought
  one up and signed the current console in on the `cutover1` build; the
  suites themselves are still not run.
- **The build-time patches apply to both apps.** The CodeMirror patch from
  proof 0.6 and the removal of unused editor languages from proof 0.8 change
  modules the current console's notebook also uses. That notebook was not
  opened in the combined build. In `cutover1` it cannot be reached. In
  `current` it is the shipping notebook, so the notebook qualification suite
  has to pass on the combined build before the first release that contains
  the start-up script.
- The governed page was compared signed out only.
- The current console built alone logs one failed request in each profile
  (`404` locally, `403` governed), most likely the browser asking for
  `/favicon.ico`; the combined build links an icon and logs none. This was
  not traced further.

### What it settles

- **D1, option (a), works as planned.** The first release of phase 1 can
  contain the start-up script with `CONSOLE_APPS=current` and change nothing
  a person sees. Cutover 1 is a change of one build setting, and cutover 2
  removes `src/legacy/` and the setting.

## 0.8 Build limits

*Run 2026-12-10 and 11 on the same builds as 0.7.*

### The limits and the script

The console server reads the whole build at start and refuses it when a limit
is broken (`crates/local/src/console/assets.rs`). The spike has
`prototype/scripts/check-build.mjs` (also at
[`proofs/check-build.mjs`](proofs/check-build.mjs)), which applies the same
rules to a `dist/` and can write the manifest:

| Rule | Limit |
| --- | --- |
| Files, counting `console.json` | 256 |
| Size of one file | 5 MiB |
| Total size | 20 MiB |
| Path depth | 4 components |
| File types | `.html` `.js` `.css` `.svg` `.woff2` |
| `index.html` | A bare `<head>` exactly once; no inline script or style; every address it names is a file of the build, on the same origin, without a query string |
| Stylesheets | No font inlined as `data:`; nothing from another origin |
| Scripts | No chunk address with a query string |
| `console.json` | Equal to the files present |

It exits with an error when a rule is broken and prints a warning when a
limit is more than 80% used.

```
node scripts/check-build.mjs dist --write-manifest
86 of 256 files (1 .html, 67 .js, 5 .css, 2 .svg, 10 .woff2, and the manifest)
4.37 MiB of 20.00 MiB; largest assets/style-BuqM5JmX.js 1.57 MiB of 5.00 MiB
ok
```

### Result

The new app in these builds has every page module as its own lazy chunk (25
modules, 45 components), which is finer than the one chunk per section the
plan asks for, and it contains JupyterLab.

| Build | Files | Size | Largest file |
| --- | --- | --- | --- |
| Current console alone, as shipped today | 125 | 3.6 MiB | 1.6 MiB |
| `current` | 20 | 2.8 MiB | 1.95 MiB |
| `cutover1` (both apps) | **86** | 4.4 MiB | 1.57 MiB |
| `new` | 71 | 4.2 MiB | 1.59 MiB |
| `cutover1` without the two measures below | 244 | 5.2 MiB | 1.57 MiB |

At cutover 1, the build with the most in it, 34% of the file limit and 22% of
the size limit are used. Without the two measures it is 95% of the file
limit. The file count is the limit that matters; size is not close.

### Where the files come from, and the two measures

| Source | Files | Measure |
| --- | --- | --- |
| Editor languages. JupyterLab lists about 100 and imports each lazily, so the bundler emits a chunk for each. The console registers Python and Markdown only | About 110 | **Leave them out.** A build plugin (`unusedLanguageModes` in `csp-patches.ts`) replaces the other languages' modules with an empty one. They could never be requested |
| Small shared chunks. With every page lazy, each icon or small component used by two pages becomes its own file: 45 files under 1 KB | About 45 | **Group them.** Two chunk groups, `icons` and `ui` (the component library), with `includeDependenciesRecursively: false` (see 0.7) |
| Page chunks | 25 to 30 | None needed |
| Fonts | 10 | None; they must stay files because `font-src` is `'self'` |
| JupyterLab's 126 icons | 0 | Inlined as `data:` images, which `img-src` allows (found in 0.6) |

The first measure also takes the `current` build from 129 files to 20.

### What the first page downloads

| Page | Files | Size | Compressed |
| --- | --- | --- | --- |
| Current console alone, local | 3 | 345 KB | 102 KB |
| `cutover1`, governed (current console) | 13 | 375 KB | 113 KB |
| `cutover1`, local (new console) | 29 | 1,407 KB | 458 KB |

The new console's first page is four times the current one's. The largest
parts are the charting library (372 KB), React (202 KB), the component
library with the prototype's sample data (181 KB) and the stylesheet
(147 KB). It is served over loopback in the local profile. In the governed
profile it crosses a network, so it is worth a budget in the check script
once the real pages exist.

### One server limit to know

The local console server answers at most **16 connections at a time** and
drops any beyond that without a reply (`server.rs`, `Semaphore::new(16)`). A
browser opens at most six to one host, so one browser is safe.
[`proofs/load-stress.mjs`](proofs/load-stress.mjs) loaded the first page 156
times, in one tab and in four tabs at once, in both profiles: about 4,400
requests, none unanswered.

### Open: an intermittent timeout

The notebook probe timed out in 3 of 8 runs on the final build, at different
points (waiting for the session on the governed page; waiting for the network
to go quiet after a reload). A fourth run failed without a recorded reason.
All of them started within a couple of minutes of starting the runtime. The
four runs on a runtime that had been up for longer passed, and so did the 156
page loads above. The cause
was not found. It did not happen on the builds before the pages were split,
but those had fewer runs. It is recorded here so that it is recognised if it
shows up in the page tests, where the first step should be to log the
requests still open when a wait times out.

**Found since, for the governed page:**
[proof 0.9](#a-fault-in-the-governed-console-just-after-it-starts) logged the
open requests and found a fault in the governed console's server just after
it starts. The waits on the local page are still unexplained.

### Limits

- The real app will have its own chunks: an API layer, about 68 routes, the
  component catalogue kept out of the build. The numbers will move. The check
  script in CI is what holds the limit, not these figures.
- Leaving out a language is only right while it is not registered. If the
  console registers a third language, the plugin's list has to change with
  it.

### What it settles

- A build with both apps, JupyterLab and a chunk per page fits with room to
  spare: 86 of 256 files.
- `check-build.mjs` goes into the build of the new app in phase 1 and runs on
  every build.

## 0.9 Governed sign-in and the relay

*Run 2026-12-11 against the same binary, with the Keycloak image that the
platform's own tests pin (26.7.4), served over TLS with the platform's test
certificate.*

Proofs 0.4, 0.5 and 0.7 stopped at the signed-out governed page, because
signing in needs an OpenID Connect provider. This step brings one up and
proves the rest: sign-in from the new console, `/api/v1` through the control
endpoint, two people with different roles, what a page sees when its session
ends, and the same from the development server.

### What was run

1. [`proofs/serve.sh`](proofs/serve.sh) `start`, with the build that has the
   new console in both profiles (`CONSOLE_APPS=new`).
2. [`proofs/idp.py`](proofs/idp.py) `start`. It starts Keycloak in a container
   with one realm, one confidential client and two people, alice and bob. It
   gives the running daemon the provider (`identity admin`, action
   `configure`), makes alice the installation administrator (action
   `bootstrap`) and restarts the governed console with `--provider keycloak`.
   The image has an arm64 variant, so this runs on an Apple silicon Mac with
   Docker under Colima. It follows the platform's
   `e2e/native/governed-console/qualify.py`, without the catalog service and
   without isolated execution, which needs Linux.
3. The spike client gained about 130 lines: sign-in and sign-out, the relay,
   the route kept across the trip to the provider, and signing in again in a
   small window.
4. [`proofs/governed-probe.mjs`](proofs/governed-probe.mjs): 39 checks, with
   alice and bob in separate browser profiles, against the binary and against
   the development server of proof 0.5.
5. [`proofs/governed-expiry.mjs`](proofs/governed-expiry.mjs): signs in, then
   calls every 20 seconds until the server refuses.
6. [`proofs/governed-current.mjs`](proofs/governed-current.mjs), on the
   cutover 1 build of proof 0.7: the current console signs in and opens its
   pages.
7. [`proofs/burst.py`](proofs/burst.py): raw connections, for the start-up
   fault described below.

### Result

All 39 checks pass.

| Area | What was checked | Result |
| --- | --- | --- |
| Signed out | Any route shows Sign in and the route is remembered; a relayed call is `401` | Pass |
| Sign-in | The form post leaves for the provider under the content security policy; the person comes back signed in, on the route they asked for; a reload and a second tab stay signed in | Pass |
| What sign-in leaves behind | Two session cookies, and one short-lived cookie while signing in, each `HttpOnly`, `SameSite=Lax` and limited to `/auth/v1`; nothing in `document.cookie`; session storage empty again; the address that carries the one-time code is answered with a redirect, so it is never a page in the tab | Pass |
| Relay, reads | Server version says `profile: governed`; lists, one record, query parameters, databases, branches and connection details | Pass |
| Relay, writes | A create answers `202` with `Retry-After` and is polled to `succeeded`; `ETag` and `If-Match` work, and a stale one is `412 revision_mismatch` | Pass |
| Relay, lost reply | The reply to a create is dropped after the server has done the work. Sending the same key again returns the same operation, and one project exists | Pass |
| Relay, refusals | An unknown path is `404`, a wrong method `405`, and an operation the governed profile does not offer is `403 unavailable_in_profile`, each as a problem with its code | Pass |
| Two people | Without a role, a project is `404` for bob and is not listed. After alice grants viewer, bob reads it and a change is `403 not_permitted` | Pass |
| Session end | Sign-out lands on Sign in and removes the cookies; the other tab gets `401` on its next call; bob stays signed in | Pass |
| Signing in again | In a small window, with the page and what it holds untouched; from a Sign in page left open; after the five-minute binding is gone; when the window is closed without signing in | Pass |
| Development server | The development page uses the session opened on the binary; relayed calls pass; the small window works from it | Pass |
| Policy | No content security violation and no page error on a console page | Pass |

On the cutover 1 build the current console signs in through the same
provider, loads none of the new console's styles, and opens all of its pages
with a project chosen, with no refused request, violation or page error (5
checks). That covers the signed-in half that proof 0.7 could not reach.

### How sign-in works from the page

1. `GET /auth/v1/context`. Signed out, it answers `authenticated: false` with
   a `csrf` value, and sets a cookie that lasts five minutes. The two belong
   together: this is the **binding** for one sign-in.
2. The page submits a form: `POST /auth/v1/login` with `csrf` as a field. It
   has to be a form and not `fetch`, because the answer is a redirect to the
   provider. The policy's `form-action 'self' https:` allows it. A provider on
   plain `http` was not tried.
3. The provider sends the browser to `/auth/v1/callback` with a one-time code.
   The server checks the binding cookie, sets the session cookies and
   redirects to `/auth/v1/console`, with no fragment.
4. The page loads again and `GET /auth/v1/context` answers
   `authenticated: true` with the person and the CSRF token for
   `/auth/v1/control`.

The server always lands on the bare page, so the route the person asked for
has to be kept by the page. The spike puts it in the tab's session storage
before leaving and removes it on return. Nothing else survives the trip.

Sign-out is the same kind of form, posted to `/auth/v1/logout` with the
session's CSRF token.

### The relay

In the governed profile an `/api/v1` request is one command on the control
endpoint, and the reply carries what the direct route would have sent:

```ts
control({ action: 'api', call: { method, path, query: [[name, value]], idempotency_key, if_match, body } })
// 200 { status, headers: { ETag, 'Retry-After' }, body }
```

- **One client, two transports.** The spike's `v1()` picks the transport from
  the profile. `start()`, `wait()` and lost-reply recovery from proof 0.4 run
  unchanged on top of it. The relay itself is about 20 lines.
- **A problem arrives inside a `200`.** The client reads the inner status and
  throws the same `ApiProblem` as on the direct route.
- **The outer status is only about the session**: `401` when there is none,
  `403` when the CSRF token is wrong. A wrong token does not end the session.
- **The browser cannot use the direct route** on a governed server. It wants a
  service token, and the session cookies are limited to `/auth/v1`.
- **Limits**: 49,152 bytes for the whole command, against 60,000 for a direct
  request body; 17 operations, as listed in
  [backend-integration.md](backend-integration.md#backend-work-the-console-is-waiting-for).
- **Two ids for one project.** Control commands take the deployment id
  (`fd42ba39-17c5-…`); `/api/v1` uses `prj_fd42ba3917c5…`, the same value
  without dashes. That is what was observed; the API layer should hold both
  and not derive one from the other.
- **`If-Match` is optional on a project update.** Without it the change is
  unconditional. The client always sends it.

### Findings that change the design

1. **A session lasts as long as the provider's access token and is not
   renewed.** The platform takes the token's lifetime, at most one hour, and
   never asks for a new one. On a Keycloak realm with default settings that
   is five minutes: in two runs the first refused call came 299 and 301
   seconds after sign-in.
   The session cookie itself lasts an hour, so it says nothing. The context
   reply has `expires_ms`, the real end. With defaults, every person loses
   their session twelve times an hour.
2. **Signing in again is a page navigation**, which discards everything the
   page holds: an unsaved query, a notebook, a half-filled form. The spike
   avoids that: a small window makes the trip, tells the page through a
   `BroadcastChannel` and closes, and the page reads its new CSRF token. The
   provider's own session is still open, so the window asks nothing and is
   gone in about a second. The page never reloads (checked with a value held
   in the page). This was run after a sign-out in another tab and after a
   real expiry at five minutes; both times the next call was answered and the
   new session had its full lifetime. The window can only be opened from a
   click, because browsers block the rest. The test browser does not block
   windows, so that part is not proved.
3. **A signed-out `GET /auth/v1/context` replaces the binding.** Two things
   follow, both seen:
   - A Sign in page left open for more than five minutes posts a binding
     whose cookie is gone, and gets a bare `403 Request refused.`
   - A second tab that loads the console while the first is at the provider
     replaces the first tab's binding. The first sign-in then ends on a bare
     `403 Sign-in refused.`

   Rules for the client, both in the spike: ask for a fresh binding
   immediately before posting the form; and from a signed-out page, never
   call `/auth/v1/context` at any other time. To find out whether a session
   is back, send a control command: it sets nothing, and answers `401` until
   there is one.
4. **Sign-out ends the console's session only.** The provider's session stays
   open, so the next click on Sign in enters as the same person without a
   password. On a shared computer that is not a sign-out. The platform does
   not call the provider's end-session endpoint.
5. **The server's refusals are bare text pages** with no way back:
   `Request refused.`, `Sign-in refused.`, `Authentication unavailable.` The
   console cannot restyle or catch them, because they answer a navigation.
   The rules in finding 3 avoid the first two.
6. **The route kept across the trip sits in session storage** for as long as
   the person is at the provider. The current console's qualification suite
   requires storage to be empty, and checks after sign-in, when it is empty
   again. A person who abandons sign-in leaves the entry until the tab
   closes. This belongs to decision D6.
7. **A page started from the development server ends on the binary's own
   page** after a full-page sign-in, because the provider returns to the
   registered address. The development page is then signed in when it is
   opened again, but the route is lost, since session storage belongs to one
   origin. The small window does not have this problem: the page watches for
   the session and closes the window itself.

### A fault in the governed console just after it starts

The first run after a restart of the governed console failed on its first
page load: the page never started. With unanswered requests logged, the cause
was visible at once: one script request, a different one each time, had no
reply after 20 seconds. This is the logging that proof 0.8 recommended for
its unexplained timeout. One of the waits recorded there, for the session on
the governed page, looks the same.

| Test | Unanswered |
| --- | --- |
| Page load in a browser right after a restart | At least 4 of 26 loads; one request each |
| Page load in a browser, console up for a while | 0 of 20 |
| Six raw connections at once, right after a restart | 4 of 12 runs (one or two connections each) |
| The same, connections 50 ms apart | 0 of 8 |
| The same at once, no restart | 0 of 12 |
| The same at once, after 7 seconds idle, no restart | 0 of 10 |
| Three bursts in a row after a restart: first, second, third | 2, 1 and 0 of 14 |

The governed console uses `tiny_http` 0.12. Its pool hands a new connection
to a waiting thread without checking that a thread is still free
(`util/task_pool.rs`): when connections arrive together, two can be given to
one thread, and the second waits until the first closes. A browser keeps its
connections open, so the request waits for good. That reading fits every row
above, but the library was not instrumented to confirm it. Why it shows only
on the first bursts after a start is not explained. The local console uses a
different server and is not affected.

What a person sees: an empty page the first time the governed console is
opened after the server starts, about one time in six here. A reload fixes
it.

What the tests do: [`proofs/warm.py`](proofs/warm.py) opens three bursts of
connections after a start and closes them, so that a stranded connection is
one of those. `serve.sh` and `idp.py` run it. The 39 checks passed on the
runs after that. It lowers the odds; it does not remove the fault.

The other waits recorded in proof 0.8 (after a reload, in a run that also
used the local page) are not explained by this.

### Limits

- **Keycloak in development mode, and the console on loopback `http`.** The
  platform's TLS ingress (`--ingress`) was not run. Cookies get `Secure`
  there, and the origin differs.
- **One provider, with default settings.** The five-minute figure is
  Keycloak's default. A provider that asks for a second factor in the small
  window was not tried.
- **The small window was not tried against a browser that blocks windows.**
- **A person who goes Back after sign-in** returns to the provider's page.
  What happens next was not looked at.
- **No catalog service, isolated execution or analytics.** They were not set
  up (isolated execution needs Linux). The control commands for them, and `workspace` commands other than
  `context` and `directory`, were not called.
- **Roles were checked on one operation**: viewer against administrator on a
  project update.
- **The current console's own qualification suites were still not run** on
  the combined build. The check here is sign-in and one pass through its
  navigation.

### What it settles

- The governed transport in `src/api` can be written as planned: `rest/` once,
  with the relay as a second transport. Step 6.1 does not need a platform
  change to start.
- The session rules are known before the shell is built: read `expires_ms`,
  expect `401` at any time, sign in again in a small window, and keep
  documents above the router (step 4.6) so that even a full reload loses
  nothing.
- Five asks for the platform, filed as issues in `supabricks/platform` and
  listed in
  [backend-integration.md](backend-integration.md#backend-work-the-console-is-waiting-for):
  renew the session (#378); end the provider's session on sign-out (#379); do
  not replace a binding that is in use (#380); refuse with a redirect to the
  console and a reason (#381); fix the start-up fault (#382).
- The open timeout of proof 0.8 has a cause for the governed page, and the
  test setup has a workaround.
