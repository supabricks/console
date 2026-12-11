# ui

Primitives and the token stylesheet of the new console. No product vocabulary
and no data fetching. See [the source layout](../README.md).

## Token stylesheet

[`index.css`](index.css) holds the colours, fonts and radius of the console
and maps them to Tailwind utilities, so `bg-card`, `text-muted-foreground`,
`text-oltp` and `border-warning/50` resolve to the tokens. The dark theme is
the class `dark` on `<html>`.

Only the new console imports it, from `src/app/main.tsx`. The current console
in `src/legacy` loads none of it, and the default build does not contain it.

Three rules keep it within the console's content security policy:

- **Fonts are files.** Hanken Grotesk Variable and JetBrains Mono Variable
  come from the `@fontsource-variable` packages as `.woff2` files of the
  build. `vite.config.ts` stops the build from inlining the small subsets as
  `data:` URLs, which `font-src 'self'` refuses, and `npm run check:build`
  fails if one is inlined.
- **No style is added at run time.** Everything is in the static stylesheet.
- **Tailwind reads class names from the new console's folders only** (`app`,
  `components`, `features`, `lib`, `ui`). A class name used anywhere else
  produces no rule.

Both font packages and Tailwind are runtime dependencies, so release assembly
copies their licence files (SIL Open Font License 1.1 for the fonts, MIT for
Tailwind, whose reset is part of the stylesheet).

## Earlier design pass

[`tokens.css`](tokens.css) and [`fonts/`](fonts/) (IBM Plex) belong to the
earlier [design system](../../docs/design-system.md). Only its
[reference page](../../docs/design-system/README.md) reads them. Neither
console uses them, they are not in any build, and they go when those documents
are retired.
