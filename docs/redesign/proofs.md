# Phase 0 proofs

[Redesign home](README.md) · [Implementation plan](implementation-plan.md#phase-0-decisions-and-proofs)

Results of the proofs in phase 0 of the plan. Each section says what was run,
what happened, and what it means for the build.

| Step | Status |
| --- | --- |
| 0.1 Policy and asset check | **Done**, both profiles |
| 0.2 Fixes for 0.1 | **Done**. No violation in either profile, and no nonce needed |
| 0.3 to 0.8 | Not started |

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

To repeat it: [`proofs/serve-and-probe.sh`](proofs/serve-and-probe.sh) takes a
built `dist/`, serves it from the binary in both profiles, runs the probe on
each and restores the platform's own console build afterwards.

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
