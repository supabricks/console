# test

Support for unit and component tests of the new console. Run them with
`npm run test:unit` (once) or `npx vitest` (watching).

A test sits beside the code it tests as `name.test.ts` or `name.test.tsx`,
imports what it needs from `vitest` and `@testing-library/react`, and follows
the layer of the folder it is in. A test file may also import from this
folder; nothing else may.

[`setup.ts`](setup.ts) runs around every test and fails a test that:

- leaves anything in `localStorage`, `sessionStorage` or `document.cookie`,
  because the console keeps nothing in the browser;
- writes a warning or an error to the browser console, because the
  qualification suite fails a page that does. A test that expects one calls
  `takeReported()` from [`guards.ts`](guards.ts) and asserts on what it
  returns.
