# Phase 0 proofs

[Redesign home](README.md) · [Implementation plan](implementation-plan.md#phase-0-decisions-and-proofs)

Results of the proofs in phase 0 of the plan. Each section says what was run,
what happened, and what it means for the build.

| Step | Status |
| --- | --- |
| 0.1 Policy and asset check | **Done**, both profiles |
| 0.2 Fixes for 0.1 | Not started. Candidate fixes are listed below |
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

To repeat it: `BASE=http://127.0.0.1:<port>/ node csp-probe.mjs routes.json out`
for the local profile, and the same with `ENTRY=/auth/v1/console` for the
governed one.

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

### Candidate fixes for 0.2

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
