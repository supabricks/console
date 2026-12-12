import type { ApiProblem } from "../problem";
import type { Invalidation } from "../queries/hooks";

// Work that outlives the request that started it. The platform has four
// kinds of it, each with its own way to start, ask, stop and find again:
//
//   an operation of /api/v1      202 and an Operation, polled by its ID
//   a statement or a query       its own resource, polled the same way
//   a feature's own run          an environment change, an apply, a publication
//   a governed execution         admitted, started, and kept alive by its poll
//
// A family says how one kind does those things, in one shape, so that the
// tracker and `useOperation` are written once.

export type Phase = "running" | "succeeded" | "failed" | "cancelled";

// What the server says of the work now, and when it asks to be asked again.
export interface Told<Handle> {
  readonly handle: Handle;
  readonly retryAfterMs?: number | null | undefined;
}

export interface OperationFamily<Handle, Args = void> {
  // Names the family where two kinds of work could have the same ID.
  readonly name: string;
  // Sends the request that starts the work. `key` is the idempotency key,
  // made when the person confirmed: asking again, and looking for what a
  // lost reply left behind, use the same one.
  submit(key: string, args: Args): Promise<Told<Handle>>;
  id(handle: Handle): string;
  phase(handle: Handle): Phase;
  status(id: string, last: Handle): Promise<Told<Handle>>;
  // After a lost reply: what the key started, or null when it started
  // nothing. For a kind where the server answers the same key with the same
  // work, this sends the request again; for the others it only asks.
  find(key: string, args: Args): Promise<Handle | null>;
  // Asks for the work to stop. The phase follows on a later poll.
  cancel?(id: string, last: Handle): Promise<unknown>;
  // Why it failed, in the server's words.
  failure?(handle: Handle): string | undefined;
  // What the work made stale, when it ends in any way.
  invalidate?(handle: Handle, change: Invalidation): unknown;
  // The poll is what keeps the work alive, so it goes on while the tab is
  // hidden and never slower than this.
  readonly heartbeatMs?: number;
}

// How far an operation has got, as a page shows it.
//
//   submitting  the request is out
//   running     the server has the work
//   unknown     the reply was lost: finding out what happened. The action
//               is not offered again while this lasts
//   succeeded, failed, cancelled
export type OperationState = "submitting" | "running" | "unknown" | "succeeded" | "failed" | "cancelled";

export interface OperationSnapshot<Handle> {
  readonly state: OperationState;
  // Null for work this console did not start.
  readonly key: string | null;
  readonly handle: Handle | null;
  // Why it could not be started, or could not be followed.
  readonly problem: ApiProblem | null;
  // It failed, and whether the server did the work is still not known:
  // the look for it was refused, or the work can no longer be asked about.
  readonly uncertain: boolean;
}

// What an operation acts on. The same shape as a toast's resource, which
// is where it goes.
export interface OperationResource {
  readonly kind: string;
  readonly name: string;
}

// What to say of an operation, to someone not looking at its page.
export interface OperationReport {
  readonly on: OperationResource;
  // "Resizing orders-db…"
  readonly started: string;
  // "orders-db resized"
  readonly finished: string;
  // "orders-db could not be resized"
  readonly failed: string;
  // Left out, a cancelled operation says nothing: the person asked for it.
  readonly cancelled?: string;
}

// Where what is said goes. The shell gives one that raises toasts.
export interface OperationReporter {
  started(on: OperationResource, message: string): void;
  finished(on: OperationResource, message: string): void;
  failed(on: OperationResource, message: string, why?: string): void;
  // Nothing more is to be said of it: take away what was.
  cleared(on: OperationResource): void;
}
