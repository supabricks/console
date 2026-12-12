# Supabricks Console

The Apache-2.0 browser UI for Supabricks: PostgreSQL and analytical workspaces,
file ingestion, branch controls, catalog datasets, portable projects, notebooks
and governed access.
This repository owns the React application, browser API client, locked frontend
dependencies, asset inventory, notices and product browser tests.

## Status

The console is being rebuilt. A build of this repository is a placeholder
page: it has none of the console's pages yet.

The console that shipped before is archived at the tag
[`current-console-final`](https://github.com/supabricks/console/tree/current-console-final), with its source, its notebook
dependencies, its qualification scripts and their fixtures. The tag
`current-console-platform-pin` is the revision `supabricks/platform` pinned
when it was archived. Neither is maintained.

## Product documentation

Start with the [console product documentation](docs/README.md):

- [Current state and direction](docs/current-state.md): implemented surfaces, product vocabulary and the Databricks reference.
- [Jobs to be done](docs/jobs-to-be-done.md): users, desired outcomes, priorities and success measures.
- [User flows](docs/user-flows.md): connected journeys, decisions, permission boundaries and recovery behavior.
- [Page structure](docs/page-structure.md): navigation, proposed routes and screen responsibilities.
- [Interactive wireframes](docs/wireframes/README.md): a standalone, clickable 17-screen structure study with synthetic data.
- [Design system](docs/design-system.md) and [visual reference](docs/design-system/README.md): cool colors, typography, controls, tables, themes and density.
- [Component architecture](docs/component-architecture.md): reusable React/TypeScript contracts and the path from shared tokens to product components.

These documents define the next product experience; proposed interactions are
distinguished from existing functionality. The
[platform documentation home](https://github.com/supabricks/platform/blob/main/docs/README.md)
owns stack architecture, implementation plans and release evidence.

## Source history

Extracted with Git history from `supabricks/platform` PR #33 at
`3d51a05c3d3df0ce67131e09ba8759720ea17252`. The notebook repairs and macOS
qualification fixture fixes are included. The legacy Kubernetes `platform/ui`
is a separate application.

## Build

Requires Git, Node 22 (minimum supported by the package: 20.19) and npm.

```bash
npm ci
npm run build
```

The result is `dist/`, including an API-versioned `console.json` inventory of
every asset and its SHA-256. Build needs no Rust, platform checkout, system
Python, database or CDN. Locked dependencies are downloaded at build time;
the installed application loads its assets locally.

`build/console-source.json` records the source commit, dirty state and lockfile
and asset-manifest hashes. Release assembly requires a clean build of the exact platform gitlink;
stale assets from a different checkout are rejected. Development builds may
record a dirty tree, but cannot be assembled into a pinned native release.

## Development

See the [source layout](src/README.md).

```bash
npm run verify           # everything CI runs, in the same order
```

| Command | What it does |
| --- | --- |
| `npm run typecheck` | Type-checks the console, the tests and the tools' configuration |
| `npm run lint` | Lints the console and the tests |
| `npm run check:boundaries` | Checks that imports follow the layers of `src` |
| `npm run test:unit` | Unit and component tests ([`src/test`](src/test/README.md)) |
| `npm run test:pages` | The console in Chrome under each profile's serving rules ([`tests`](tests/README.md)) |
| `npm run test:stories` | Every story of the catalogue under each profile's content security policy |
| `npm run test:catalogue` | Every story of the component catalogue: screenshot and accessibility check |
| `npm run catalogue` | Opens the component catalogue |
| `npm run check:build` | Checks `dist/` against the console server's rules |
| `npm run check:licenses` | Checks that every shipped package has a licence notice |
| `npm run contract local\|governed` | Serves `dist/` under the platform's rules, without an API |

The browser tests need Chrome once: `npx playwright install chromium`.

## Platform integration

`supabricks/platform` pins this repository as the `console/` Git submodule.
It builds that exact source revision and packages `dist/` under `share/console`.
The platform serves the UI and owns authentication, the HTTP/WebSocket bridge,
PostgreSQL/Sail/Jupyter processes, ingestion, notebook files and installation.

For local development, edit the console submodule in a platform worktree:

```bash
git submodule update --init console
npm ci --prefix console
npm run build --prefix console
cargo run -p supabricks-local -- console --project /absolute/project --no-open
```

Start/configure the runtime using platform's source-build instructions first.
Commit UI changes here; update the platform gitlink in a separate PR after
qualification. Both repositories retain lockfiles and their own CI.

The local host contract is same-origin `/api/`, an authenticated launch fragment,
and a host-generated `supabricks-style-nonce` meta element.
The governed console uses its separate authenticated API and server-managed
OIDC session; it must not fall back to local-owner authorization. See the
[governed server guide](https://github.com/supabricks/platform/blob/main/docs/handbook/governed-server.md).
Opening `dist/index.html` as a file is not a functioning runtime.
Moving the source makes future reuse on `supabricks.io` possible; hosted-to-local
authentication and connection transport remain a later product phase.

## Qualification

CI type-checks, lints, tests and builds on Linux and macOS, and checks the
build against the platform's rules for serving it. Nothing here runs the
console against a real `supabricks` binary yet; that returns with the first
page that reads data.

The platform's workflows and end-to-end scripts still call the archived
console's qualification scripts (`scripts/qualify*.mjs`,
`scripts/governed-qualify.mjs`) and expect its pages. They work at the
revision the platform pins today and must change before it pins a revision
without them.

`licenses/` supplements upstream package notices where an npm tarball omits
the licence text. See [`licenses/README.md`](licenses/README.md).
