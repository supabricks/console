import { LIMITS, clamp } from "@/lib/limits";
import { restProblem } from "../problem";
import type { Schema } from "../rest/client";
import { PROJECT_ID, SEED_TIME, sampleSeed } from "./seed";
import type { Seed, TableSeed } from "./seed";

// The backend the fixture transport answers from: the sample installation,
// held in memory and changed by what is asked of it. Nothing in it reads the
// real clock or makes a random value, so the same calls give the same
// answers.

type Operation = Schema<"Operation">;
type Statement = Schema<"Statement">;

// Refuses a request the way /api/v1 does.
export function refuse(status: number, code: string, title: string, detail?: string): never {
  throw restProblem(status, { code, title, status, ...(detail === undefined ? {} : { detail }) });
}

interface Work {
  readonly operation: Operation;
  reads: number;
  // What the work does when it succeeds, and what stopping it leaves.
  readonly finish: () => void;
  readonly undo: () => void;
}

export interface Starting {
  readonly kind: string;
  readonly target: Schema<"ResourceRef">;
  readonly key: string | undefined;
  readonly finish: () => void;
  readonly undo?: () => void;
}

export interface Ran {
  readonly statement: Statement;
  reads: number;
  // What it ends as, at its first status read. Null runs until cancelled.
  readonly outcome: Pick<Statement, "state" | "result" | "error"> | null;
}

export interface WorldOptions {
  readonly seed?: Seed | undefined;
  // How many times an operation is read before it is over.
  readonly operationReads?: number | undefined;
}

export interface World {
  // The project that is open: the one the sample's data belongs to.
  readonly projectId: string;
  readonly projects: Schema<"Project">[];
  databases: Schema<"Database">[];
  branches: Schema<"Branch">[];
  readonly tables: readonly TableSeed[];
  readonly roles: Schema<"Role">[];
  readonly extensions: Schema<"Extension">[];
  savedQueries: Schema<"SavedQuery">[];
  readonly statements: Map<string, Ran>;
  readonly operations: Operation[];

  now(): string;
  // Time passing: the transport's delays, and a test's own.
  pass(ms: number): void;
  // The next ID with a prefix: "db_f1", "db_f2".
  id(prefix: string): string;

  // Starts long work, which goes on as its operation is read.
  begin(starting: Starting): Operation;
  // One status read of an operation.
  read(id: string): Operation;
  cancel(id: string): Operation;
  // Sets what is counted from what there is.
  recount(): void;
}

export function createWorld(options: WorldOptions = {}): World {
  const seed = options.seed ?? sampleSeed();
  const operationReads = options.operationReads ?? 2;
  let clock = Date.parse(SEED_TIME);
  let made = 0;
  const works = new Map<string, Work>();

  const world: World = {
    projectId: seed.projects[0]?.id ?? PROJECT_ID,
    projects: seed.projects,
    databases: seed.databases,
    branches: seed.branches,
    tables: seed.tables,
    roles: seed.roles,
    extensions: seed.extensions,
    savedQueries: seed.savedQueries,
    statements: new Map(),
    operations: [],

    now: () => new Date(clock).toISOString().replace(".000Z", "Z"),
    pass(ms) {
      clock += ms;
    },
    id: (prefix) => `${prefix}_f${++made}`,

    begin({ kind, target, key, finish, undo }) {
      const operation: Operation = {
        id: world.id("op"),
        kind,
        state: "running",
        project_id: world.projectId,
        target,
        actor: { id: "pri_local_owner", kind: "local_owner", label: "You" },
        ...(key === undefined ? {} : { idempotency_key: key }),
        created_at: world.now(),
        started_at: world.now(),
        finished_at: null,
        cancellable: true,
      };
      // Newest first, as the platform lists them.
      world.operations.unshift(operation);
      works.set(operation.id, { operation, reads: 0, finish, undo: undo ?? (() => {}) });
      return operation;
    },

    read(id) {
      const operation = world.operations.find((each) => each.id === id);
      if (!operation) return refuse(404, "not_found", "No such operation.");
      const work = works.get(id);
      if (work && operation.state === "running" && ++work.reads >= operationReads) {
        work.finish();
        operation.state = "succeeded";
        operation.finished_at = world.now();
        operation.cancellable = false;
        world.recount();
      }
      return operation;
    },

    cancel(id) {
      const operation = world.operations.find((each) => each.id === id);
      if (!operation) return refuse(404, "not_found", "No such operation.");
      if (operation.state !== "running" && operation.state !== "pending")
        return refuse(409, "not_cancellable", "The operation is already over.");
      works.get(id)?.undo();
      operation.state = "cancelled";
      operation.finished_at = world.now();
      operation.cancellable = false;
      world.recount();
      return operation;
    },

    recount() {
      for (const branch of world.branches)
        branch.child_count = world.branches.filter((each) => each.parent_id === branch.id).length;
      for (const database of world.databases)
        database.branch_count = world.branches.filter((each) => each.database_id === database.id).length;
      const open = world.projects.find((each) => each.id === world.projectId);
      if (open) open.counts = { databases: world.databases.length, branches: world.branches.length };
    },
  };
  world.recount();
  return world;
}

// ---- What the handlers share ----

// The ETag of a resource with a revision.
export const etagOf = (resource: { revision: number }) => `"${resource.revision}"`;

// Checks the revision a change was made against.
export function fence(resource: { revision: number }, ifMatch: string | undefined, required: boolean): void {
  if (ifMatch === undefined) {
    if (required) refuse(428, "precondition_required", "Send the revision this change was made against.");
    return;
  }
  if (ifMatch !== etagOf(resource) && ifMatch !== "*")
    refuse(412, "revision_mismatch", "It has changed since it was read.", "Read it again, then make the change.");
}

interface Paging {
  readonly limit?: number | string | undefined;
  readonly cursor?: string | undefined;
}

// One page of a list. A cursor is where the next page starts, and means
// nothing to who holds it.
export function page<Item>(all: readonly Item[], query: Paging): { items: Item[]; next_cursor: string | null } {
  const limit = clamp(Number(query.limit ?? LIMITS.page.default) || LIMITS.page.default, LIMITS.page);
  let from = 0;
  if (query.cursor !== undefined) {
    const read = /^f(\d+)$/.exec(query.cursor);
    if (!read) return refuse(400, "invalid_request", "The cursor is not one this list gave.");
    from = Number(read[1]);
  }
  const items = all.slice(from, from + limit);
  return { items, next_cursor: from + limit < all.length ? `f${from + limit}` : null };
}

// ---- Statements ----
//
// The fixtures do not run SQL. A statement is answered by what it looks
// like: one that names a table of the sample gets that table's first rows,
// one that names no table gets a single value, one that writes while
// read-only or names a table that is not there fails as PostgreSQL would,
// and one that sleeps runs until it is cancelled.

const WRITES = /^\s*(insert|update|delete|create|alter|drop|truncate|grant|revoke)\b/i;

export function outcomeOf(world: World, run: Schema<"StatementRun">): Ran["outcome"] {
  const failed = (sqlstate: string, message: string): Ran["outcome"] => ({
    state: "failed",
    result: null,
    error: { sqlstate, message },
  });
  if (/pg_sleep/i.test(run.sql)) return null;
  const verb = WRITES.exec(run.sql)?.[1];
  if (verb) {
    if (run.read_only) return failed("25006", `cannot execute ${verb.toUpperCase()} in a read-only transaction`);
    return { state: "succeeded", result: { columns: [], rows: [], row_count: 0 }, error: null };
  }
  const named = /\bfrom\s+"?([a-z_][\w.]*)"?/i.exec(run.sql)?.[1];
  if (named === undefined || named.startsWith("pg_"))
    return {
      state: "succeeded",
      result: { columns: [{ name: "?column?", type: "integer" }], rows: [["1"]], row_count: 1 },
      error: null,
    };
  const [first, second] = named.split(".");
  const table = world.tables.find(({ detail }) =>
    second === undefined ? detail.name === first : detail.schema === first && detail.name === second,
  );
  if (!table) return failed("42P01", `relation "${named}" does not exist`);
  const count = Math.min(run.max_rows, table.held);
  const rows = Array.from({ length: count }, (_, index) => table.row(index));
  return {
    state: "succeeded",
    result: {
      columns: table.detail.columns.map(({ name, type }) => ({ name, type })),
      rows,
      row_count: rows.length,
    },
    error: null,
  };
}
