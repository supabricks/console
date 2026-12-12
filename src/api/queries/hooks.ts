import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient, UseQueryResult } from "@tanstack/react-query";
import { useMemo } from "react";
import type { ControlClient } from "../control/client";
import type { ApiProblem } from "../problem";
import type { Input, OperationId, Output } from "../rest/client";
import type { OPERATIONS } from "../rest/operations";
import type { Reply } from "../transport/transport";
import type { WorkspaceClient } from "../workspace/client";
import type { Options } from "../workspace/command";
import { useApi } from "./context";
import { isUnder, keys } from "./keys";
import type { ControlDomain, PathValues, RestDomain, WorkspaceDomain } from "./keys";
import { POLL } from "./polling";

// Reads. A page reads through one of these and never calls the client in
// an effect: the cache asks once however many components read the same
// thing, gives the call up when the last of them has gone, and stops a poll
// that nothing on screen reads.

// The operations that only read.
export type ReadId = {
  [Id in OperationId]: (typeof OPERATIONS)[Id]["method"] extends "GET" ? Id : never;
}[OperationId];

export type ReadInput<Id extends ReadId> = Omit<Input<Id>, "signal" | "deadlineMs">;

export interface ReadOptions<Data> {
  // False while what the read needs is not known yet.
  enabled?: boolean;
  // Ask again this often while something on screen reads it and the tab is
  // visible. One of POLL, or a function of what was last read: false stops.
  pollMs?: number | false | ((data: Data | undefined) => number | false);
  // How long what was read is shown without asking again, where the
  // default is wrong: Infinity for what cannot change while the console is
  // open.
  staleMs?: number;
}

export type RestQuery<Id extends ReadId> = UseQueryResult<Output<Id>, ApiProblem> & {
  // The revision the resource was read at, to send back as `ifMatch` with a
  // change to it. Null where the server gave none.
  readonly etag: string | null;
};

type LooseCall = (id: OperationId, input: object) => Promise<Reply<unknown>>;

// A read of /api/v1, by the operation's id.
export function useRest<Id extends ReadId>(
  id: Id,
  input: ReadInput<Id>,
  options: ReadOptions<Output<Id>> = {},
): RestQuery<Id> {
  const { rest } = useApi();
  const { pollMs } = options;
  const result = useQuery<Reply<Output<Id>>, ApiProblem>({
    queryKey: keys.restRead(id, input as { path?: PathValues; query?: Record<string, unknown> }),
    queryFn: ({ signal }) =>
      (rest.call as unknown as LooseCall)(id, { ...input, signal }) as Promise<Reply<Output<Id>>>,
    ...(options.enabled === undefined ? {} : { enabled: options.enabled }),
    ...(options.staleMs === undefined ? {} : { staleTime: options.staleMs }),
    ...(pollMs === undefined
      ? {}
      : { refetchInterval: typeof pollMs === "function" ? (query) => pollMs(query.state.data?.data) : pollMs }),
  });
  // The cache keeps the whole reply, so that the revision is the one the
  // data came with. A page sees the data.
  return { ...result, data: result.data?.data, etag: result.data?.etag ?? null } as RestQuery<Id>;
}

// A read through one of the older commands. The key says which, under its
// domain: ["environment", "inspect"], ["catalog", "datasets", "owned"].
export function useWorkspace<Data>(
  key: readonly [WorkspaceDomain, ...unknown[]],
  read: (workspace: WorkspaceClient, options: Options) => Promise<Data>,
  options: ReadOptions<Data> = {},
): UseQueryResult<Data, ApiProblem> {
  const { workspace } = useApi();
  const { pollMs } = options;
  return useQuery<Data, ApiProblem>({
    queryKey: keys.workspaceDomain(...key),
    queryFn: ({ signal }) => read(workspace, { signal }),
    ...(options.enabled === undefined ? {} : { enabled: options.enabled }),
    ...(options.staleMs === undefined ? {} : { staleTime: options.staleMs }),
    ...(pollMs === undefined
      ? {}
      : { refetchInterval: typeof pollMs === "function" ? (query) => pollMs(query.state.data) : pollMs }),
  });
}

// A read through one of the governed commands. The key says which, under
// its domain and its project: ["sources", deployment], ["policy", deployment].
export function useControl<Data>(
  key: readonly [ControlDomain, ...unknown[]],
  read: (control: ControlClient, options: Options) => Promise<Data>,
  options: ReadOptions<Data> = {},
): UseQueryResult<Data, ApiProblem> {
  const { control } = useApi();
  const { pollMs } = options;
  return useQuery<Data, ApiProblem>({
    queryKey: keys.controlDomain(...key),
    queryFn: ({ signal }) => read(control, { signal }),
    ...(options.enabled === undefined ? {} : { enabled: options.enabled }),
    ...(options.staleMs === undefined ? {} : { staleTime: options.staleMs }),
    ...(pollMs === undefined
      ? {}
      : { refetchInterval: typeof pollMs === "function" ? (query) => pollMs(query.state.data) : pollMs }),
  });
}

// The local console's project, branches, runtime state and capabilities.
// The one poll every local page shares.
export function useOverview(options: { enabled?: boolean } = {}) {
  return useWorkspace(["overview"], (workspace, call) => workspace.overview(call), {
    ...options,
    pollMs: POLL.runtime,
  });
}

// The version and the profile of the server. They do not change while the
// console is open: a server of another version ends the session.
export function useServerVersion(options: { enabled?: boolean } = {}) {
  return useRest("getServerVersion", {}, { ...options, staleMs: Infinity });
}

// What a change makes stale. Everything named is marked, and what is on
// screen is read again; nothing is read that no page shows.
export function invalidation(client: QueryClient) {
  return {
    // Every read of a domain of /api/v1, or those under the path values
    // given: domain("branches", { project, database }).
    domain: (domain: RestDomain, path?: PathValues) =>
      client.invalidateQueries({ queryKey: keys.restDomain(domain, path) }),
    // Every read of /api/v1 under the path values given, whatever its
    // domain: everything of one database, when it is deleted.
    under: (path: PathValues) =>
      client.invalidateQueries({ predicate: (query) => isUnder(query.queryKey, path) }),
    // Every read of a domain of the older commands, or those of one command.
    workspace: (domain: WorkspaceDomain, ...rest: readonly unknown[]) =>
      client.invalidateQueries({ queryKey: keys.workspaceDomain(domain, ...rest) }),
    // Every read of a domain of the governed commands, or those of one
    // project.
    control: (domain: ControlDomain, ...rest: readonly unknown[]) =>
      client.invalidateQueries({ queryKey: keys.controlDomain(domain, ...rest) }),
    everything: () => client.invalidateQueries(),
  };
}

export type Invalidation = ReturnType<typeof invalidation>;

export function useInvalidate(): Invalidation {
  const client = useQueryClient();
  return useMemo(() => invalidation(client), [client]);
}
