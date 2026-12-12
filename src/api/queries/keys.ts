import { OPERATIONS } from "../rest/operations";

// One scheme for every key in the query cache, so that what a change makes
// stale can be named without knowing which pages have read what.
//
//   ["rest", domain, path values, operation, query]
//   ["workspace", domain, command, ...arguments]
//   ["control", domain, ...arguments]
//
// A key is matched from its start, and an object in it is matched by the
// fields that are given. So ["rest", "branches", { project, database }] is
// every read of that database's branches, whichever operation made it.

export type RestDomain = (typeof OPERATIONS)[keyof typeof OPERATIONS]["domain"];

export type WorkspaceDomain = "overview" | "notebooks" | "environment" | "catalog" | "project";

export type ControlDomain = "identity" | "projects" | "policy" | "sources" | "executions";

export type PathValues = Readonly<Record<string, string | number | undefined>>;

// Path values as the key has them: as text, and without what was not given.
function values(path: PathValues): Record<string, string> {
  const kept: Record<string, string> = {};
  for (const [name, value] of Object.entries(path)) if (value !== undefined) kept[name] = String(value);
  return kept;
}

export const keys = {
  rest: ["rest"] as const,
  // Every read of a domain, or those under the path values given.
  restDomain: (domain: RestDomain, path: PathValues = {}) => ["rest", domain, values(path)] as const,
  // One read.
  restRead: (
    id: keyof typeof OPERATIONS,
    input: { readonly path?: PathValues | undefined; readonly query?: Readonly<Record<string, unknown>> | undefined },
  ) => ["rest", OPERATIONS[id].domain, values(input.path ?? {}), id, input.query ?? {}] as const,
  workspace: ["workspace"] as const,
  // Every read of a domain of the older commands, or those of one command.
  workspaceDomain: (domain: WorkspaceDomain, ...rest: readonly unknown[]) =>
    ["workspace", domain, ...rest] as const,
  control: ["control"] as const,
  // Every read of a domain of the governed commands, or those of one
  // project: controlDomain("sources", deployment).
  controlDomain: (domain: ControlDomain, ...rest: readonly unknown[]) => ["control", domain, ...rest] as const,
};

// Whether a key is a read of /api/v1 under all of the path values given,
// whatever its domain: everything of one project, or of one branch.
export function isUnder(key: readonly unknown[], path: PathValues): boolean {
  if (key[0] !== "rest") return false;
  const has = key[2];
  if (typeof has !== "object" || has === null) return false;
  const wanted = values(path);
  return Object.entries(wanted).every(([name, value]) => (has as Record<string, unknown>)[name] === value);
}
