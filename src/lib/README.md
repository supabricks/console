# lib

Formatters, validators, clock and deep-link helpers. See [the source layout](../README.md).

- [`theme.ts`](theme.ts): the theme, which follows the system until the user chooses.
- [`style-singleton.ts`](style-singleton.ts): stands in for the package
  `react-style-singleton`, so that locking the page's scrolling behind an
  overlay adds no `<style>` element. See
  [the primitives](../ui/README.md#libraries-that-would-add-a-style-element).
