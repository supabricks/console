```text
ui/            Primitives and the token stylesheet. No product vocabulary, no data fetching.
components/    Patterns: page furniture, data display, forms, dialogs, the workbench kit.
               Built only from ui/. No product vocabulary, no data fetching.
features/
  <domain>/    Domain components, hooks and pages for one section.
               May use ui/, components/ and api/.
api/           Typed client, commands, operation polling, the capability model.
app/           Shell, routes, providers. main.tsx is the console's entry.
lib/           Formatters, validators, clock, deep-link helpers.
test/          Support for unit and component tests. Only a test may import it.
```

A test (`name.test.tsx`) and a catalogue story (`name.stories.tsx`) sit beside
the code they cover and follow its layer.

Dependencies point downwards only: `features` uses `components`, which uses
`ui`. `ui` and `components` never import `api`, a feature, or sample data.

`npm run check:boundaries` enforces these rules. It resolves every import to
a file first, so a relative path and the `@/` alias (`@/ui/button` is
`src/ui/button`) are treated alike. A feature may import another feature only
through `features/shared`.

The source is type-checked under `tsconfig.app.json` and linted by
`npm run lint`.

One build serves both profiles. The governed profile is the one whose address
starts with `/auth/v1/`.
