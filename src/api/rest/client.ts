import type { Reply, Transport } from "../transport/transport";
import { OPERATIONS } from "./operations";
import type { components, operations } from "./schema";

// The client of /api/v1. Every operation of the platform's specification is
// called by its id, with its parameters and its body typed from the
// specification and its answer typed the same way:
//
//   const page = await rest.call("listDatabases", { path: { project } });
//   page.data.items[0]?.name
//
// It builds a Call and gives it to the transport, so the same client works
// in the local profile, in the governed one (where the call is relayed) and
// on fixtures.

type Table = typeof OPERATIONS;

// A schema of the specification by its name: Schema<"Database">.
export type Schema<Name extends keyof components["schemas"]> = components["schemas"][Name];

// What the body of a request is, when it is JSON.
type JsonBody<Op> = Op extends { requestBody?: infer Declared }
  ? [NonNullable<Declared>] extends [never]
    ? { readonly kind: "none" }
    : NonNullable<Declared> extends { content: { "application/json": infer Sent } }
      ? { readonly kind: "json"; readonly body: Sent; readonly optional: undefined extends Declared ? true : false }
      : { readonly kind: "other" }
  : { readonly kind: "none" };

// The operations this client can call: those the platform serves at the
// pinned commit. One that is described and not served yet is not here, so a
// feature cannot be written against it by accident; neither is the one
// upload, whose body is a file and is streamed.
export type OperationId = {
  [Id in keyof Table & keyof operations]: Table[Id]["served"] extends true
    ? JsonBody<operations[Id]> extends { kind: "other" }
      ? never
      : Id
    : never;
}[keyof Table & keyof operations];

// One part of an operation's parameters under its own name: left out when
// the operation has none, optional when none of them is required.
type Part<Name extends string, Given> = [NonNullable<Given>] extends [never]
  ? unknown
  : undefined extends Given
    ? { readonly [Key in Name]?: NonNullable<Given> }
    : { readonly [Key in Name]: Given };

// The two headers the specification has, under the names a Call gives them.
// (An operation without headers has `never` there, and every name is a key
// of never.)
type Fence<Headers, Header extends string, Name extends string> = [Headers] extends [never]
  ? unknown
  : Header extends keyof Headers
    ? undefined extends Headers[Header]
      ? { readonly [Key in Name]?: string }
      : { readonly [Key in Name]: string }
    : unknown;

type Body<Op> =
  JsonBody<Op> extends { kind: "json"; body: infer Sent; optional: infer Optional }
    ? Optional extends true
      ? { readonly body?: Sent }
      : { readonly body: Sent }
    : unknown;

type Parameters<Id extends OperationId> = operations[Id]["parameters"];

export type Input<Id extends OperationId> = Part<"path", Parameters<Id>["path"]> &
  Part<"query", Parameters<Id>["query"]> &
  Fence<NonNullable<Parameters<Id>["header"]>, "Idempotency-Key", "idempotencyKey"> &
  Fence<NonNullable<Parameters<Id>["header"]>, "If-Match", "ifMatch"> &
  Body<operations[Id]> & {
    readonly signal?: AbortSignal | undefined;
    readonly deadlineMs?: number | undefined;
  };

// What an operation answers with when it succeeds: the body of its 200, 201
// or 202, and null for a 204.
type Answer<Response> = Response extends { content: { "application/json": infer Data } } ? Data : null;
export type Output<Id extends OperationId> = {
  [Status in keyof operations[Id]["responses"] & (200 | 201 | 202 | 204)]: Answer<
    operations[Id]["responses"][Status]
  >;
}[keyof operations[Id]["responses"] & (200 | 201 | 202 | 204)];

// An operation with nothing required is called with its id alone.
type Arguments<Id extends OperationId> =
  Record<never, never> extends Input<Id> ? [input?: Input<Id>] : [input: Input<Id>];

export interface RestClient {
  call<Id extends OperationId>(id: Id, ...input: Arguments<Id>): Promise<Reply<Output<Id>>>;
}

interface Loose {
  readonly path?: Readonly<Record<string, string | number>>;
  readonly query?: Readonly<Record<string, string | number | boolean | undefined>>;
  readonly idempotencyKey?: string;
  readonly ifMatch?: string;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
  readonly deadlineMs?: number;
}

// The address of an operation, with each `{name}` of its path filled in.
export function addressOf(id: keyof Table, values: Readonly<Record<string, string | number>> = {}): `/${string}` {
  const filled = OPERATIONS[id].path.replace(/\{([^}]+)\}/g, (_, name: string) => {
    const value = values[name];
    if (value === undefined || value === "") throw new Error(`${id} needs "${name}" in its path`);
    return encodeURIComponent(String(value));
  });
  return filled as `/${string}`;
}

export function createRestClient(transport: Transport): RestClient {
  return {
    call(id, ...given) {
      const operation = OPERATIONS[id];
      // The types say so already; this is for a caller that got past them.
      if (!operation.served) throw new Error(`${id} is not served by the platform at the pinned commit`);
      const input: Loose = given[0] ?? {};
      return transport.request({
        surface: "rest",
        method: operation.method,
        path: addressOf(id, input.path),
        query: input.query,
        ...("body" in input ? { body: input.body } : {}),
        idempotencyKey: input.idempotencyKey,
        ifMatch: input.ifMatch,
        signal: input.signal,
        deadlineMs: input.deadlineMs,
      });
    },
  };
}
