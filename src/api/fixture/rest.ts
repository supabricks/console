import { LIMITS } from "@/lib/limits";
import type { Input, OperationId, Output, Schema } from "../rest/client";
import type { Profile } from "../transport/transport";
import { etagOf, fence, outcomeOf, page, refuse } from "./world";
import type { World } from "./world";

// What the fixtures answer to /api/v1, one function for each operation.
// Each is typed by the operation's own request and reply, so an answer of
// the wrong shape does not compile.
//
// An operation with no function here is refused, by name. It is added by
// the pull request that builds the page that calls it.

export interface Asked<Id extends OperationId> {
  readonly path: Input<Id> extends { readonly path: infer Values } ? Values : Record<never, never>;
  readonly query: Input<Id> extends { readonly query?: infer Values } ? Partial<NonNullable<Values>> : Record<never, never>;
  readonly body: Input<Id> extends { readonly body?: infer Sent } ? Sent : undefined;
  readonly idempotencyKey: string | undefined;
  readonly ifMatch: string | undefined;
  readonly profile: Profile;
}

export interface Answered<Data> {
  readonly data: Data;
  // Left out: 200.
  readonly status?: number;
  readonly etag?: string;
  readonly retryAfterMs?: number;
}

export type RestHandlers = { readonly [Id in OperationId]?: (asked: Asked<Id>, world: World) => Answered<Output<Id>> };

type Database = Schema<"Database">;
type Branch = Schema<"Branch">;

const ACTIVE_BRANCHES = LIMITS.branches.active;

function projectOf(world: World, id: string): Schema<"Project"> {
  return world.projects.find((each) => each.id === id) ?? refuse(404, "not_found", "No such project.");
}

// The sample's data is the open project's. Another project of the list is
// there and has nothing in it.
function open(world: World, id: string): boolean {
  projectOf(world, id);
  return id === world.projectId;
}

function databaseOf(world: World, path: { project: string; database: string }): Database {
  const found = open(world, path.project) ? world.databases.find((each) => each.id === path.database) : undefined;
  return found ?? refuse(404, "not_found", "No such database.");
}

function branchOf(world: World, path: { project: string; database: string; branch: string }): Branch {
  const database = databaseOf(world, path);
  const found = world.branches.find((each) => each.id === path.branch && each.database_id === database.id);
  return found ?? refuse(404, "not_found", "No such branch.");
}

function tableOf(world: World, path: { project: string; database: string; branch: string; schema: string; table: string }) {
  branchOf(world, path);
  const found = world.tables.find(({ detail }) => detail.schema === path.schema && detail.name === path.table);
  return found ?? refuse(404, "not_found", "No such table.");
}

const accepted = (operation: Schema<"Operation">): Answered<Schema<"Operation">> => ({
  status: 202,
  data: operation,
  retryAfterMs: 1_000,
});

const changed = <Resource extends { revision: number }>(resource: Resource): Answered<Resource> => {
  resource.revision += 1;
  return { data: resource, etag: etagOf(resource) };
};

const shown = <Resource extends { revision: number }>(resource: Resource): Answered<Resource> => ({
  data: resource,
  etag: etagOf(resource),
});

// Suspends or resumes: the state in between now, the state after when the
// operation is over, and the state before if it is stopped.
function turn(
  world: World,
  what: "database" | "branch",
  target: Database | Branch,
  also: readonly Branch[],
  to: "suspended" | "running",
  key: string | undefined,
) {
  const all = [target, ...also];
  const before = all.map((each) => each.state);
  if (target.state === to) return refuse(409, "conflict", `It is already ${to}.`);
  for (const each of all) each.state = to === "suspended" ? "suspending" : "resuming";
  return accepted(
    world.begin({
      kind: `${what}.${to === "suspended" ? "suspend" : "resume"}`,
      target: { kind: what, id: target.id, label: target.name },
      key,
      finish: () => {
        for (const each of all) {
          each.state = to;
          each.revision += 1;
        }
      },
      undo: () => all.forEach((each, index) => (each.state = before[index] ?? each.state)),
    }),
  );
}

type Row = (string | null)[];

interface Condition {
  column: string;
  op: string;
  value?: string;
}

function conditionsOf(filter: unknown): Condition[] {
  if (filter === undefined) return [];
  let read: unknown;
  try {
    read = typeof filter === "string" ? JSON.parse(filter) : filter;
  } catch {
    return refuse(400, "invalid_request", "The filter is not JSON.");
  }
  if (!Array.isArray(read) || read.length > LIMITS.rows.filters)
    return refuse(400, "invalid_request", `A filter is at most ${LIMITS.rows.filters} conditions.`);
  return read as Condition[];
}

const NUMERIC = /^(bigint|integer|smallint|numeric|real|double)/;

function compare(type: string, left: string, right: string): number {
  if (NUMERIC.test(type)) return Number(left) - Number(right);
  return left < right ? -1 : left > right ? 1 : 0;
}

function meets(type: string, value: string | null, { op, value: wanted = "" }: Condition): boolean {
  if (op === "is_null") return value === null;
  if (op === "not_null") return value !== null;
  if (value === null) return false;
  if (op === "contains") return value.toLowerCase().includes(wanted.toLowerCase());
  const order = compare(type, value, wanted);
  switch (op) {
    case "eq":
      return order === 0;
    case "ne":
      return order !== 0;
    case "lt":
      return order < 0;
    case "lte":
      return order <= 0;
    case "gt":
      return order > 0;
    case "gte":
      return order >= 0;
    default:
      return refuse(400, "invalid_request", `"${op}" is not an operator.`);
  }
}

export const REST: RestHandlers = {
  // ---- Server and projects ----
  getServerVersion: ({ profile }) => ({
    data: { version: "0.0.0-fixture", api_version: "v1", profile, schema_version: 1 },
  }),
  listProjects: ({ query }, world) => ({ data: page(world.projects, query) }),
  getProject: ({ path }, world) => shown(projectOf(world, path.project)),
  updateProject({ path, body, ifMatch }, world) {
    const project = projectOf(world, path.project);
    fence(project, ifMatch, false);
    if (body.name !== undefined) {
      if (world.projects.some((each) => each !== project && each.name === body.name))
        return refuse(409, "name_taken", "A project has that name.");
      project.name = body.name;
    }
    if (body.description !== undefined) project.description = body.description;
    return changed(project);
  },
  getProjectDeletionImpact({ path }, world) {
    const mine = open(world, path.project);
    return {
      data: {
        removes: mine
          ? { databases: world.databases.length, branches: world.branches.length }
          : projectOf(world, path.project).counts,
        blocked_by: [],
      },
    };
  },

  // ---- Databases ----
  listDatabases: ({ path, query }, world) => ({
    data: page(open(world, path.project) ? world.databases : [], query),
  }),
  getDatabase: ({ path }, world) => shown(databaseOf(world, path)),
  createDatabase({ path, body, idempotencyKey }, world) {
    if (!open(world, path.project)) return refuse(404, "not_found", "No such project.");
    if (world.databases.some((each) => each.name === body.name))
      return refuse(409, "name_taken", "A database has that name.");
    if (world.branches.length >= ACTIVE_BRANCHES)
      return refuse(429, "capacity_exhausted", `A project has at most ${ACTIVE_BRANCHES} branches.`);
    const id = world.id("db");
    const main: Branch = {
      id: world.id("br"),
      database_id: id,
      name: "main",
      parent_id: null,
      state: "provisioning",
      is_default: true,
      created_from: null,
      restored_from_backup_id: null,
      created_at: world.now(),
      expires_at: null,
      child_count: 0,
      connections: { open: 0, limit: 256 },
      revision: 1,
    };
    const database: Database = {
      id,
      name: body.name,
      state: "provisioning",
      postgres_version: "17.8",
      default_branch_id: main.id,
      branch_count: 1,
      holds_project_default: false,
      connections: { open: 0, limit: 256 },
      created_at: world.now(),
      revision: 1,
    };
    world.databases.push(database);
    world.branches.push(main);
    world.recount();
    const remove = () => {
      world.databases = world.databases.filter((each) => each !== database);
      world.branches = world.branches.filter((each) => each !== main);
    };
    return accepted(
      world.begin({
        kind: "database.create",
        target: { kind: "database", id, label: body.name },
        key: idempotencyKey,
        finish: () => {
          database.state = "running";
          main.state = "running";
        },
        undo: remove,
      }),
    );
  },
  updateDatabase({ path, body, ifMatch }, world) {
    const database = databaseOf(world, path);
    fence(database, ifMatch, false);
    if (world.databases.some((each) => each !== database && each.name === body.name))
      return refuse(409, "name_taken", "A database has that name.");
    database.name = body.name;
    return changed(database);
  },
  deleteDatabase({ path, ifMatch, idempotencyKey }, world) {
    const database = databaseOf(world, path);
    fence(database, ifMatch, true);
    if (database.holds_project_default)
      return refuse(409, "delete_blocked", "It holds the project's default branch.");
    const before = database.state;
    database.state = "deleting";
    return accepted(
      world.begin({
        kind: "database.delete",
        target: { kind: "database", id: database.id, label: database.name },
        key: idempotencyKey,
        finish: () => {
          world.databases = world.databases.filter((each) => each !== database);
          world.branches = world.branches.filter((each) => each.database_id !== database.id);
        },
        undo: () => (database.state = before),
      }),
    );
  },
  suspendDatabase({ path, idempotencyKey }, world) {
    const database = databaseOf(world, path);
    const running = world.branches.filter((each) => each.database_id === database.id && each.state === "running");
    return turn(world, "database", database, running, "suspended", idempotencyKey);
  },
  resumeDatabase({ path, idempotencyKey }, world) {
    const database = databaseOf(world, path);
    // Its default branch comes back with it; the others when they are used.
    const main = world.branches.filter((each) => each.id === database.default_branch_id && each.state === "suspended");
    return turn(world, "database", database, main, "running", idempotencyKey);
  },
  getDatabaseConnection({ path, query }, world) {
    const database = databaseOf(world, path);
    const branch = branchOf(world, { ...path, branch: query.branch ?? database.default_branch_id });
    return {
      data: {
        available: branch.state === "running",
        branch_id: branch.id,
        host: "127.0.0.1",
        port: 54_321 + world.databases.indexOf(database),
        database: "postgres",
        role: "app_owner",
        sslmode: "disable",
      },
    };
  },

  // ---- Branches ----
  listBranches: ({ path, query }, world) => {
    const database = databaseOf(world, path);
    return { data: page(world.branches.filter((each) => each.database_id === database.id), query) };
  },
  getBranch: ({ path }, world) => shown(branchOf(world, path)),
  createBranch({ path, body, idempotencyKey }, world) {
    const database = databaseOf(world, path);
    const parent = branchOf(world, { ...path, branch: body.parent_id ?? database.default_branch_id });
    if (world.branches.some((each) => each.database_id === database.id && each.name === body.name))
      return refuse(409, "name_taken", "A branch of this database has that name.");
    if (world.branches.length >= ACTIVE_BRANCHES)
      return refuse(429, "capacity_exhausted", `A project has at most ${ACTIVE_BRANCHES} branches.`);
    const branch: Branch = {
      id: world.id("br"),
      database_id: database.id,
      name: body.name,
      parent_id: parent.id,
      state: "provisioning",
      is_default: false,
      created_from: body.from ?? { kind: "head" },
      restored_from_backup_id: null,
      created_at: world.now(),
      expires_at: body.expires_at ?? null,
      child_count: 0,
      connections: { open: 0, limit: 256 },
      revision: 1,
    };
    world.branches.push(branch);
    world.recount();
    return accepted(
      world.begin({
        kind: "branch.create",
        target: { kind: "branch", id: branch.id, label: branch.name },
        key: idempotencyKey,
        finish: () => (branch.state = "running"),
        undo: () => (world.branches = world.branches.filter((each) => each !== branch)),
      }),
    );
  },
  updateBranch({ path, body, ifMatch }, world) {
    const branch = branchOf(world, path);
    fence(branch, ifMatch, false);
    if (body.name !== undefined) {
      const taken = world.branches.some(
        (each) => each !== branch && each.database_id === branch.database_id && each.name === body.name,
      );
      if (taken) return refuse(409, "name_taken", "A branch of this database has that name.");
      branch.name = body.name;
    }
    if (body.expires_at !== undefined) {
      if (branch.is_default && body.expires_at !== null)
        return refuse(409, "conflict", "A default branch does not expire.");
      branch.expires_at = body.expires_at;
    }
    return changed(branch);
  },
  deleteBranch({ path, ifMatch, idempotencyKey }, world) {
    const branch = branchOf(world, path);
    fence(branch, ifMatch, true);
    if (branch.is_default) return refuse(409, "delete_blocked", "It is the database's default branch.");
    if (branch.child_count > 0) return refuse(409, "delete_blocked", "Other branches were made from it.");
    const before = branch.state;
    branch.state = "deleting";
    return accepted(
      world.begin({
        kind: "branch.delete",
        target: { kind: "branch", id: branch.id, label: branch.name },
        key: idempotencyKey,
        finish: () => (world.branches = world.branches.filter((each) => each !== branch)),
        undo: () => (branch.state = before),
      }),
    );
  },
  suspendBranch: ({ path, idempotencyKey }, world) =>
    turn(world, "branch", branchOf(world, path), [], "suspended", idempotencyKey),
  resumeBranch: ({ path, idempotencyKey }, world) =>
    turn(world, "branch", branchOf(world, path), [], "running", idempotencyKey),
  setDefaultBranch({ path }, world) {
    const database = databaseOf(world, path);
    const branch = branchOf(world, path);
    for (const each of world.branches)
      if (each.database_id === database.id && each.is_default && each !== branch) {
        each.is_default = false;
        each.revision += 1;
      }
    branch.is_default = true;
    branch.expires_at = null;
    database.default_branch_id = branch.id;
    database.revision += 1;
    return changed(branch);
  },

  // ---- Operations ----
  listOperations({ path, query }, world) {
    const all = open(world, path.project) ? world.operations : [];
    const key = query.idempotency_key;
    return { data: page(key === undefined ? all : all.filter((each) => each.idempotency_key === key), query) };
  },
  getOperation({ path }, world) {
    open(world, path.project);
    const operation = world.read(path.operation);
    return operation.state === "running" ? { data: operation, retryAfterMs: 1_000 } : { data: operation };
  },
  cancelOperation({ path }, world) {
    open(world, path.project);
    return { status: 202, data: world.cancel(path.operation) };
  },

  // ---- Tables ----
  listTables({ path, query }, world) {
    branchOf(world, path);
    const all = world.tables.map(({ detail }) => ({
      schema: detail.schema,
      name: detail.name,
      kind: detail.kind,
      row_estimate: detail.row_estimate,
      size_bytes: detail.size_bytes,
      comment: detail.comment,
    }));
    return { data: page(all, query) };
  },
  getTable: ({ path }, world) => ({ data: tableOf(world, path).detail }),
  listTableRows({ path, query }, world) {
    const table = tableOf(world, path);
    const columns = table.detail.columns.map(({ name, type }) => ({ name, type }));
    const at = (name: string) => {
      const index = columns.findIndex((column) => column.name === name);
      return index < 0 ? refuse(400, "invalid_request", `The table has no column "${name}".`) : index;
    };
    let rows: Row[] = Array.from({ length: table.held }, (_, index) => table.row(index));
    for (const condition of conditionsOf(query.filter)) {
      const index = at(condition.column);
      rows = rows.filter((row) => meets(columns[index]?.type ?? "", row[index] ?? null, condition));
    }
    if (query.sort !== undefined) {
      const index = at(query.sort);
      const type = columns[index]?.type ?? "";
      const down = query.order === "desc";
      // Nulls come last ascending and first descending.
      rows.sort((left, right) => {
        const [a, b] = [left[index] ?? null, right[index] ?? null];
        if (a === null || b === null) return (a === null ? 1 : 0) - (b === null ? 1 : 0);
        return compare(type, a, b);
      });
      if (down) rows.reverse();
    }
    const { items, next_cursor } = page(rows, query);
    return {
      data: { columns, primary_key: table.detail.primary_key, items, truncated: [], next_cursor },
    };
  },

  // ---- SQL ----
  runStatement({ path, body }, world) {
    if (!open(world, path.project)) return refuse(404, "not_found", "No such project.");
    const branch = world.branches.find((each) => each.id === body.branch_id);
    if (!branch) return refuse(404, "not_found", "No such branch.");
    if (branch.state !== "running") return refuse(409, "conflict", "The branch is not running.");
    const statement: Schema<"Statement"> = {
      id: world.id("stm"),
      database_id: branch.database_id,
      branch_id: branch.id,
      sql: body.sql,
      read_only: body.read_only,
      max_rows: body.max_rows,
      timeout_ms: body.timeout_ms,
      state: "running",
      started_at: world.now(),
      elapsed_ms: 0,
      result: null,
      error: null,
    };
    world.statements.set(statement.id, { statement, reads: 0, outcome: outcomeOf(world, body) });
    return { status: 201, data: statement, retryAfterMs: 500 };
  },
  getStatement({ path }, world) {
    const ran = world.statements.get(path.statement);
    if (!ran || !open(world, path.project)) return refuse(404, "not_found", "No such statement.");
    const { statement } = ran;
    if (statement.state === "running" && ran.outcome) {
      ran.reads += 1;
      Object.assign(statement, ran.outcome, { elapsed_ms: 12 * ran.reads });
    }
    return statement.state === "running" ? { data: statement, retryAfterMs: 500 } : { data: statement };
  },
  cancelStatement({ path }, world) {
    const ran = world.statements.get(path.statement);
    if (!ran || !open(world, path.project)) return refuse(404, "not_found", "No such statement.");
    if (ran.statement.state === "running") {
      ran.statement.state = "cancelled";
      ran.statement.error = { sqlstate: "57014", message: "canceling statement due to user request" };
    }
    return { data: ran.statement };
  },
  listSavedQueries: ({ path, query }, world) => ({
    data: page(open(world, path.project) ? world.savedQueries : [], query),
  }),
  getSavedQuery({ path }, world) {
    const found = open(world, path.project) ? world.savedQueries.find((each) => each.id === path.query) : undefined;
    return shown(found ?? refuse(404, "not_found", "No such saved query."));
  },
  createSavedQuery({ path, body }, world) {
    if (!open(world, path.project)) return refuse(404, "not_found", "No such project.");
    if (world.savedQueries.some((each) => each.title === body.title))
      return refuse(409, "name_taken", "A saved query has that title.");
    const saved: Schema<"SavedQuery"> = { id: world.id("sq"), ...body, updated_at: world.now(), revision: 1 };
    world.savedQueries.push(saved);
    return { status: 201, data: saved, etag: etagOf(saved) };
  },
  updateSavedQuery({ path, body, ifMatch }, world) {
    const saved = open(world, path.project) ? world.savedQueries.find((each) => each.id === path.query) : undefined;
    if (!saved) return refuse(404, "not_found", "No such saved query.");
    fence(saved, ifMatch, false);
    if (body.title !== undefined && world.savedQueries.some((each) => each !== saved && each.title === body.title))
      return refuse(409, "name_taken", "A saved query has that title.");
    if (body.title !== undefined) saved.title = body.title;
    if (body.sql !== undefined) saved.sql = body.sql;
    if (body.branch_id !== undefined) saved.branch_id = body.branch_id;
    saved.updated_at = world.now();
    return changed(saved);
  },
  deleteSavedQuery({ path, ifMatch }, world) {
    const saved = open(world, path.project) ? world.savedQueries.find((each) => each.id === path.query) : undefined;
    if (!saved) return refuse(404, "not_found", "No such saved query.");
    fence(saved, ifMatch, false);
    world.savedQueries = world.savedQueries.filter((each) => each !== saved);
    return { status: 204, data: null };
  },

  // ---- Roles and extensions ----
  listRoles({ path, query }, world) {
    databaseOf(world, path);
    return { data: page(world.roles, query) };
  },
  listExtensions({ path, query }, world) {
    branchOf(world, path);
    return { data: page(world.extensions, query) };
  },
  enableExtension({ path, body }, world) {
    branchOf(world, path);
    const extension = world.extensions.find((each) => each.name === path.extension);
    if (!extension) return refuse(404, "not_found", "No such extension.");
    extension.enabled = true;
    extension.installed_version = extension.default_version;
    extension.schema = body.schema;
    return { data: extension };
  },
  disableExtension({ path }, world) {
    branchOf(world, path);
    const extension = world.extensions.find((each) => each.name === path.extension);
    if (!extension) return refuse(404, "not_found", "No such extension.");
    if (extension.required) return refuse(409, "conflict", "The platform needs this extension.");
    extension.enabled = false;
    extension.installed_version = null;
    extension.schema = null;
    return { status: 204, data: null };
  },
};
