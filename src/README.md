# Source layout

`boot.ts` is the only entry of the build. It starts one of two consoles:

- `legacy/` is the current console. It is kept working and unchanged until the
  new console replaces it, one profile at a time, and is then deleted.
- Everything else is the new console, in layers:

```text
ui/            Primitives and the token stylesheet. No product vocabulary, no data fetching.
components/    Patterns: page furniture, data display, forms, dialogs, the workbench kit.
               Built only from ui/. No product vocabulary, no data fetching.
features/
  <domain>/    Domain components, hooks and pages for one section.
               May use ui/, components/ and api/.
api/           Typed client, commands, operation polling, the capability model.
app/           Shell, routes, providers. main.tsx is the new console's entry.
lib/           Formatters, validators, clock, deep-link helpers.
test/          Support for unit and component tests. Only a test may import it.
```

A test (`name.test.tsx`) and a catalogue story (`name.stories.tsx`) sit beside
the code they cover and follow its layer.

Dependencies point downwards only: `features` uses `components`, which uses
`ui`. `ui` and `components` never import `api`, a feature, or sample data.
Nothing in the new console imports from `legacy/`, and `legacy/` imports
nothing from the new console.

`npm run check:boundaries` enforces these rules. It resolves every import to
a file first, so a relative path and the `@/` alias (`@/ui/button` is
`src/ui/button`) are treated alike. A feature may import another feature only
through `features/shared`.

The new console is type-checked under `tsconfig.app.json`, which is stricter
than the current console's `tsconfig.legacy.json`, and linted by `npm run
lint`. The current console is not linted.

The build setting `CONSOLE_APPS` chooses which console serves which profile:

| Value | Local profile | Governed profile |
| --- | --- | --- |
| `current` (default) | current | current |
| `cutover1` | new | current |
| `new` | new | new |

A console that serves no profile is left out of the build.
