# api

Typed client, commands, operation polling and the capability model. See
[the source layout](../README.md). This is the only code that knows how the
console's three API surfaces differ; a feature calls a typed function and
never builds a request.

| File | What it has |
| --- | --- |
| [`problem.ts`](problem.ts) | `ApiProblem`: one error type for every surface. `sessionLost`, `outcomeUnknown` |
| [`transport/transport.ts`](transport/transport.ts) | `Transport`, `Call`, `Reply`: how the console talks to a backend |
| [`transport/local.ts`](transport/local.ts) | `createLocalTransport`: the local profile, by `fetch` to the console's own origin |
| [`transport/launch.ts`](transport/launch.ts) | `takeLaunchToken`, `watchLaunchLinks`: the launch link's token, out of the address |
| [`rest/client.ts`](rest/client.ts) | `createRestClient`: every operation of `/api/v1` by its id, typed. `Schema`, `Input`, `Output` |
| [`rest/schema.ts`](rest/schema.ts) | Generated: the types of the platform's API specification |
| [`rest/operations.ts`](rest/operations.ts) | Generated: `OPERATIONS`, where each operation is and whether the platform serves it |
| [`rest/bounds.ts`](rest/bounds.ts) | Generated: `BOUNDS`, the patterns, lengths and ranges the specification puts on values. [`src/lib`](../lib/README.md) is tested against it |
| [`workspace/client.ts`](workspace/client.ts) | `createWorkspaceClient`: the older commands, for the domains `/api/v1` does not have yet |
| [`workspace/overview.ts`](workspace/overview.ts) | `getOverview`, `Overview`, `Capabilities`, `Target` and `targetOf` |
| [`workspace/notebooks.ts`](workspace/notebooks.ts) | Notebook files, kernels, tickets, and a notebook's refresh |
| [`workspace/environment.ts`](workspace/environment.ts) | The Python environment and its operations |
| [`workspace/catalog.ts`](workspace/catalog.ts) | Catalog tables, publications and shared datasets |
| [`workspace/project.ts`](workspace/project.ts) | The project's definition, its plan and apply, and packages |
| [`queries/client.ts`](queries/client.ts) | `createQueries`: the query cache, its rules, and the session-lost path |
| [`queries/provider.tsx`](queries/provider.tsx), [`queries/context.ts`](queries/context.ts) | `ApiProvider` and `useApi`: the clients and the cache, for everything under the provider |
| [`queries/hooks.ts`](queries/hooks.ts) | `useRest`, `useWorkspace`, `useOverview`, `useServerVersion`; `invalidation` and `useInvalidate` |
| [`queries/keys.ts`](queries/keys.ts) | `keys`: the one scheme for query keys |
| [`queries/polling.ts`](queries/polling.ts) | `POLL` and `operationPollMs`: how often the console asks by itself |
| [`operations/use-operation.ts`](operations/use-operation.ts) | `useOperation`: long work, as a page uses it |
| [`operations/tracker.ts`](operations/tracker.ts) | `createOperationTracker`: submits, polls, and finds what a lost reply left behind |
| [`operations/family.ts`](operations/family.ts) | `OperationFamily`: how one kind of long work is started, asked about, stopped and found again |
| [`operations/families.ts`](operations/families.ts) | `restOperation`, `statementOperation`, `environmentOperation`, `projectApply`, `publication` |
| [`capabilities/registry.ts`](capabilities/registry.ts) | `FEATURES`: every feature that is not always there, once |
| [`capabilities/availability.ts`](capabilities/availability.ts) | `availability(feature, asking)`: the rules, with no React in them |
| [`capabilities/hooks.ts`](capabilities/hooks.ts) | `useProfile`, `useCapability`, `useCapabilities` |
| [`capabilities/context.ts`](capabilities/context.ts) | `AccessContext`: a governed person's role, given by the shell |
| [`fixture/transport.ts`](fixture/transport.ts) | `createFixtureTransport`: a backend in memory, which can be made to misbehave |
| [`fixture/seed.ts`](fixture/seed.ts) | `sampleSeed`: the prototype's sample installation, in the platform's shapes |
| [`fixture/world.ts`](fixture/world.ts) | `createWorld`: what the fixtures answer from, and how long work goes on in it |
| [`fixture/rest.ts`](fixture/rest.ts), [`fixture/workspace.ts`](fixture/workspace.ts) | The answers, one function for each operation or command |

## The three surfaces

| | `rest` | `workspace` | `control` |
| --- | --- | --- | --- |
| Where | `/api/v1/...` | `/api/overview`, `/api/workspace`, the notebook routes | `POST /auth/v1/control` |
| Profile | Local directly; governed through the `api` command | Local | Governed |
| A change carries | `X-CSRF-Token` | `X-Supabricks-CSRF` | `X-CSRF-Token` |
| Every call carries | | `X-Supabricks-Console: 1` | |
| A failure is | A problem document with a `code` | `{error: {message}}`, or the daemon's diagnostic | `{error: "<one sentence>"}` |

A `Call` says which surface it is for, and a `Transport` knows how to make
it in its profile. The local transport is here; the governed one and the
one in memory for the catalogue and the page tests come later, and nothing
above the transport changes when they do.

## Rules

- **A failure is an `ApiProblem`.** Its `code` is one of the codes of
  `/api/v1`, or one of five the client adds for what no server described:
  `network`, `timeout`, `bad_reply`, `version_mismatch`, `unknown`. A
  workspace diagnostic and a governed sentence are mapped to the same codes
  by their status, and a diagnostic's own code is kept in `origin`.
  The interface decides what to do from `code`, never from the words.
- **A write is never sent twice.** Not by the transport, whatever went
  wrong. When `outcomeUnknown(problem)` is true nothing says whether the
  server did what was asked, and the caller asks what happened, with the
  same key, before anything is sent again.
- **`retryable` is about later, not about now.** It says the same request
  may succeed in a while. It is the daemon's word where it gave one.
- **Every call has a deadline**, a little longer than the server's own for
  that route (`DEADLINES`), so that the server's answer arrives first. The
  deadline covers reading the answer. A call the daemon is given longer for
  says so with `deadlineMs`.
- **A call given up through its `signal` rejects with the signal's
  reason**, not with a problem: the page that asked has gone, and there is
  nobody to tell.
- **The session's token is in memory only.** A reload asks for it again
  under the cookie (`open(null)`).
- **A session lost is told once, to the shell**, through `onSessionLost`: a
  401 from any call, or an answer from a runtime of another version. A
  launch link that does not open a session is not that: it is the answer
  to `open`.
- **No request leaves the origin.** Every address the transport makes
  starts with `/api/`.

## `/api/v1`

The types are the platform's own. Its API specification is copied into
[`platform-api/`](../../platform-api/README.md) at a pinned commit, and
`rest/schema.ts`, `rest/operations.ts` and `rest/bounds.ts` are generated
from the copy. None is edited: `npm run check:api` fails when one is not
what the copy generates, and a type that looks wrong is a fault to report
against the specification.

```ts
const rest = createRestClient(transport);

const page = await rest.call("listDatabases", { path: { project }, query: { limit: 50 } });
page.data.items; // Schema<"Database">[]

const started = await rest.call("createDatabase", {
  path: { project },
  idempotencyKey, // required where the specification requires it
  body: { name: "reporting" },
});
started.data; // Schema<"Operation">, and started.retryAfterMs
```

- **An operation is named by its id**, never by an address. The client
  fills in the path and escapes each part.
- **Only what the platform serves can be called.** An operation the
  specification describes and the platform does not route yet (`served:
  false`) is not an `OperationId`, so a page cannot be written against it by
  accident. When the pin moves and the platform has it, it appears.
- **A key or a revision the specification requires is required here**, as
  `idempotencyKey` and `ifMatch`.
- **What a call resolves with is the answer of its 200, 201 or 202**, and
  `null` for a 204. Everything else rejects with an `ApiProblem`.
- `OPERATIONS` also has each operation's `profiles` and least `role`, which
  the capability registry reads.
- The one operation whose body is a file, `uploadImportSource`, is not
  called through this client: an upload is streamed and reports progress.

## The older commands

Notebooks, the Python environment, the catalog and the project's
definition have no `/api/v1` route yet. They are commands on the local
console's older routes, and `workspace/` has one function for each, with
the fields the daemon reads and the answer it gives.

```ts
const workspace = createWorkspaceClient(transport);

const overview = await workspace.overview();
const status = await workspace.environment.inspect();
const plan = await workspace.project.apply.plan(CURRENT, { adopt: {} });
const started = await workspace.project.apply.apply(CURRENT, { plan, key });
```

- **Local profile only.** A governed transport refuses them with
  `unavailable_in_profile`. The capability registry keeps their pages out
  of a governed console, so that is not something a person sees.
- **Field names are the daemon's**, in snake case, so that what a function
  takes is what is sent. The daemon refuses a command with a field it does
  not know, so a function names each field it sends: handing it a whole
  kernel where it asks for `{id, generation}` is safe.
- **The types are read from the daemon's source** at the commit
  `platform-api/` is pinned to. Nothing generates them and nothing checks
  them when the pin moves: they are reviewed by hand with it.
- **A branch is named by a `Target`**: its ID with the revision the console
  last saw, made by `targetOf` from the overview in the cache when the
  command is sent. One that was kept is refused as stale.
- **A command that starts work takes a `key`**, which the caller makes when
  the person confirms. Each family has its own way to ask what a key
  started (`find`, or the list); `useOperation` uses it after a lost reply.
- **Each fence is the daemon's own**: `expected_revision` on a notebook
  file, `generation` on a kernel, `expected` on an environment change, the
  whole reviewed `plan` on an apply. A stale one is answered with a
  `conflict`.
- **Project commands, and collecting environments, are given 130 s**,
  because the daemon is given 120 s for them; everything else has the
  surface's 10 s. The daemon's own time for the rest is 2 s, or 6 s for a
  kernel or an environment, and when it passes the answer is a 503.
- **A 503 from these routes leaves the outcome unknown**
  (`outcomeUnknown`): the daemon was late or failed part of the way, and
  may have done what was asked.
- **Notebook files are read, listed and renamed as commands**
  (`notebook_files`), where a failure has a code. **A save goes to
  `/api/notebooks/contents`**, which takes 8 MiB where a command takes
  60,000 bytes, and which answers 409 to every failure with a sentence and
  no code. After a save fails so, the file is read again before anything
  is said about it. The ticket route answers the same way.
- Work that runs on is polled with the domain's own status command, and
  each says when it is done: an environment operation at `ready`, an apply
  at `succeeded`, a publication at `published` or `retired` (and a failure
  there is an `error` on an unchanged state), a metadata request at
  `complete`.

Not here, because they are not a request and an answer in JSON: a kernel's
WebSocket channels and the kernel model JupyterLab reads, which the
notebook editor opens itself, and uploads.

When the platform gives one of these domains to `/api/v1`, its file here is
deleted and its pages move to `rest/`.

## Reading

A page reads through a hook, and never calls a client in an effect. The
cache ([TanStack Query](https://tanstack.com/query)) asks once however many
components read the same thing, gives a call up when the last of them has
gone, and stops a poll nothing on screen reads.

```tsx
const databases = useRest("listDatabases", { path: { project } });
const database = useRest("getDatabase", { path: { project, database: id } });
database.data; // Schema<"Database"> | undefined
database.etag; // goes back as `ifMatch` with a change to it

const environment = useWorkspace(["environment", "inspect"], (workspace, call) =>
  workspace.environment.inspect(call),
);

const runs = useRest("listSyncRuns", { path: { project, pipeline } }, { pollMs: POLL.list });
```

- **One scheme for keys**: `["rest", domain, path values, operation,
  query]` and `["workspace", domain, command, ...]`. A page never writes a
  key: `useRest` makes it from the operation, and `useWorkspace` is given
  the part after `"workspace"`.
- **A change says what it made stale** with `useInvalidate()`:
  `domain("branches", { project, database })`, `under({ database })` for
  everything of one resource whatever its domain, `workspace("catalog",
  "datasets")`. What is on screen is read again; nothing is read that no
  page shows.
- **Polling has a budget.** The local console server answers 16 connections
  at a time and drops the rest. So: one poll of the overview
  (`useOverview`, every 5 s), one for each visible list that changes by
  itself (`POLL.list`, 10 s), one for each running operation
  (`operationPollMs`). A poll stops while the tab is hidden and catches up
  when it is shown.
- **A read that got no answer is asked once more**, a second later. One
  that was answered, with anything, is not. **A change is never sent
  again**: the cache's default for a mutation is no retry, and nothing
  overrides it.
- **What was read is shown for 5 s without asking again** (`STALE_MS`), so
  that moving between pages that read the same thing asks once. A page
  passes `staleMs` where that is wrong.
- **The browser being offline pauses nothing.** The library would wait for
  the network; the local console is on this machine.
- **A lost session is one event.** `createQueries` hears of it from the
  transport (a 401 from any call) and from the cache (a problem made above
  the transport, such as an overview this console cannot read), empties the
  cache, and tells the shell once. `resume()` after a session is open
  again.
- **The revision travels with what was read.** The cache keeps the whole
  reply; `useRest` gives the data and its `etag` together, from the same
  answer.

## Long work

Anything that outlives its request is started, then asked about. The
platform has four kinds of it, each with its own way to do that, and a
**family** puts one kind into one shape: `submit`, `status`, `find`,
`cancel`, and which of its states mean it is over.

```tsx
const family = useMemo(
  () =>
    restOperation(rest, project, (key, name: string) =>
      rest.call("createDatabase", { path: { project }, idempotencyKey: key, body: { name } }),
    ),
  [rest, project],
);
const create = useOperation(family, {
  report: (name) => ({
    on: { kind: "database", name },
    started: `Creating ${name}…`,
    finished: `${name} created`,
    failed: `${name} could not be created`,
  }),
});

<Button disabled={create.busy} onClick={() => create.start(name)}>Create</Button>
{create.state === "unknown" && "Checking what happened"}
```

| State | Means |
| --- | --- |
| `idle` | Nothing started |
| `submitting` | The request is out |
| `running` | The server has the work |
| `unknown` | The reply was lost, and what happened is being found out. The action is not offered |
| `succeeded`, `failed`, `cancelled` | Over. `problem` says why it could not be started or followed; `uncertain` that it failed without the outcome being known |

- **The key is made when the person confirms**, once, in `start`. A second
  click while the work is in hand does nothing.
- **A lost reply is asked about, never guessed at.** When the request that
  starts the work gets no answer (`outcomeUnknown`), the family's `find` is
  asked what the key started. Found, it is followed as if the reply had
  come. Not found, it is looked for once more two seconds later, because
  the request may still have been on its way, and only then is it a
  failure. A look that gets no answer is made again; one that is refused
  ends as `failed` and `uncertain`.
- **What `find` does is the family's.** An operation of `/api/v1`, an
  environment change and an apply are looked up by key, and the request is
  not sent again. A statement and a publication are asked about by sending
  the same request with the same key, because that is how their server
  answers: the same key gives the same work, and makes no second.
- **The tracker follows the work, not the page.** It is made with the
  query cache and lives as long as the console. A page that goes away
  leaves its operation polled, reported and tidied up after; a page that
  is shown running work in a list passes it as `running` and follows the
  same poll. One operation has one poll.
- **Polling** follows the server's `Retry-After`, or `operationPollMs`. It
  stops while the tab is hidden and catches up when it is shown, except
  for a family with `heartbeatMs`, whose poll is what keeps the work alive.
- **A poll that gets no answer goes on.** One that is refused (the work
  has been forgotten, or may not be read) ends as `failed` and `uncertain`.
- **When it ends, in any way, the family says what it made stale**, and
  what is on screen is read again.
- **What is said of it** (`report`) goes to an `OperationReporter`, which
  the shell gives to `createQueries` and which raises the toasts. This
  layer cannot import them.
- **A lost session stops every poll.**

## What is available

Whether a feature can be used depends on three things: the profile, what
the installation has, and in a governed console the person's role. No page
works that out for itself. It asks:

```tsx
const continuous = useCapability("sync.continuous");
if (continuous.status === "hidden") return null;
<Radio disabled={continuous.status !== "available"} />
```

| Answer | What the person sees | When |
| --- | --- | --- |
| `available` | The page or the control | |
| `unavailable`, `capability` | It, with one line naming what is missing | The installation lacks something that could be installed |
| `unavailable`, `permission` | The control, with who can use it (`least`) | A governed person can read the page and may not take the action |
| `hidden` | Nothing, and its address is not found | The profile does not have it, the platform does not serve it yet, the person may not read it, or what the installation has is not known yet |

- **A feature names what it calls**, and its profiles and least role are
  read from the platform's specification through `OPERATIONS`. They are not
  written in the registry, so a new pin that offers an operation to the
  governed profile changes what the console shows with no edit here.
- **A page is one entry, and so is each action that needs more than reading
  the page does.** A person without the role for a page does not see it;
  without the role for an action, they see who can take it.
- **The local owner holds every role.** What the installation has comes
  from the overview's `capabilities`: a flag that is on, or a group of
  commands at version 1 or later.
- **A governed console has no overview.** It is told the person's role by
  the shell, through `ApiProvider`'s `access`. Until it is, nothing that
  needs a role is shown. The installation's administrator is not thereby a
  project's.
- **There is no "coming soon".** A feature the platform does not have is
  not in the registry. It is added by the pull request that builds its
  page.
- **This decides what is shown, not what is allowed.** The server refuses
  what a person may not do, whatever the console shows.

The route table, the sidebar and the command palette use `useCapabilities`,
which answers for every feature from one reading.

## Without a backend

`createFixtureTransport()` is the third transport: the sample installation
of the design's prototype, in memory. The component catalogue, the page
tests and design review run on it, and so can anyone with no runtime at
hand. Everything above the transport is the same code as against a real
one.

```ts
const fixture = createFixtureTransport();
const queries = createQueries({ transport: fixture, onSessionLost });
<ApiProvider transport={fixture} queries={queries}>…</ApiProvider>
```

- **It behaves, it does not replay.** A database that is created is in the
  next list, being provisioned, and is running once its operation has been
  read twice. A change against a stale revision is refused with 412, a
  delete without one with 428, a name in use with `name_taken`. A key sent
  again gets the same work as it is now, and a key sent with another
  request is refused.
- **It is deterministic.** No real clock (`world.now()` starts at the
  sample's moment and moves by the delays asked for), no random values, IDs
  counted from one. The same calls get the same answers.
- **It is typed by the generated types.** The seed is `Schema<"Database">[]`
  and so on, and each answer is its operation's `Output`. A fixture that no
  longer matches the API does not compile.
- **It does not run SQL.** A statement is answered by what it looks like:
  the rules are at `outcomeOf` in [`fixture/world.ts`](fixture/world.ts).
- **What it has no answer for is refused by name**: "The fixtures have no
  answer for listSyncPipelines yet." The refusal is never one that looks
  like a lost reply. The pull request that builds a page adds the answers
  the page needs, to `REST` or to the workspace handlers.

It can be made to misbehave:

| Call | Effect |
| --- | --- |
| `fixture.delay(300)` | Every answer takes 300 ms. None by default, so a test does not wait |
| `fixture.slow("listDatabases", 5_000)` | The next one takes 5 s more |
| `fixture.fail("createDatabase", { status: 409, code: "name_taken" })` | The next one is refused, and nothing is done |
| `fixture.lose("createDatabase", "after")` | The work is done and no answer comes: a timeout |
| `fixture.lose("createDatabase", "before")` | The request never arrives: a network failure |
| `fixture.endSession()` | Everything answers 401, and `onSessionLost` is told |

A call is named by its operation (`"createDatabase"`), or `"workspace:"`
and a route or an action of `/api/workspace` (`"workspace:overview"`,
`"workspace:project"`), or matched by a function of the call. A fault is
for the next matching call, or for as many as its last argument says. A
wait honours the call's `signal` and `deadlineMs` as a real transport does.

A test arranges the backend through `fixture.world`, reads what was sent
from `fixture.calls`, and gives answers of its own with the `rest`,
`workspace` and `control` options. `profile: "governed"` refuses what the
specification does not offer that profile, and the older routes.

## Starting, in the local profile

```ts
// First, as the entry module loads: before the router can see the fragment.
const token = takeLaunchToken();
const transport = createLocalTransport();
const session = await transport.open(token); // rejects with status 401: signed out
// A launch link opened in this tab later changes only the fragment.
watchLaunchLinks((again) => void transport.open(again)); // before the router's listener
```

The token is 64 hexadecimal characters after `#launch=`, and nothing else
in the fragment. It is taken out by replacing the history entry that held
it, so going back never shows it, and it travels once, in the body of
`POST /api/session`.
