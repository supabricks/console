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
