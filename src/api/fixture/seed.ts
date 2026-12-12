import type { Schema } from "../rest/client";

// The sample installation of the design's prototype, in the shapes the
// platform sends. A page on fixtures shows the rows its prototype screen
// shows, so the two can be compared side by side.
//
// Everything here is typed by the types generated from the platform's
// specification: a seed that no longer matches the API does not compile.
//
// Where the prototype shows something the platform would not hold, the
// sample follows the platform: two of its branch names have a "/", which no
// name may, and here have a hyphen.

// The moment the sample is of. Nothing in the fixtures reads the real clock.
export const SEED_TIME = "2026-10-09T12:00:00Z";

// The open project. Its ID is what /api/v1 makes of its deployment ID.
export const DEPLOYMENT_ID = "0f8b6c1e-4a2d-4c7b-9e31-5d2a7c90b1e4";
export const DEFINITION_ID = "c41d7a52-9b0e-4f63-8a17-2e5d90c3b6f8";
export const PROJECT_ID = `prj_${DEPLOYMENT_ID.replaceAll("-", "")}`;

const CONNECTION_LIMIT = 256;

export interface TableSeed {
  readonly detail: Schema<"TableDetail">;
  // Row `index` (from 0) of the table, in the order of its columns, as the
  // text the API sends.
  readonly row: (index: number) => (string | null)[];
  // How many rows the fixtures hold of it: enough for several pages.
  readonly held: number;
}

export interface Seed {
  readonly projects: Schema<"Project">[];
  readonly databases: Schema<"Database">[];
  readonly branches: Schema<"Branch">[];
  // The tables of every branch: the sample has one schema of them.
  readonly tables: TableSeed[];
  readonly roles: Schema<"Role">[];
  readonly extensions: Schema<"Extension">[];
  readonly savedQueries: Schema<"SavedQuery">[];
}

const project = (
  id: string,
  name: string,
  created: string,
  counts: Schema<"Project">["counts"],
): Schema<"Project"> => ({
  id,
  name,
  description: "",
  source_id: `src_${id.slice(4)}`,
  path: `~/projects/${name}`,
  created_at: `${created}T09:00:00Z`,
  revision: 1,
  counts,
  my_role: null,
});

const database = (
  id: string,
  name: string,
  state: Schema<"Database">["state"],
  main: string,
  branches: number,
  open: number,
  created: string,
): Schema<"Database"> => ({
  id,
  name,
  state,
  postgres_version: "17.8",
  default_branch_id: main,
  branch_count: branches,
  holds_project_default: id === "db_app",
  connections: { open, limit: CONNECTION_LIMIT },
  created_at: `${created}Z`,
  revision: 1,
});

const HEAD: Schema<"BranchPoint"> = { kind: "head" };

const branch = (
  id: string,
  db: string,
  name: string,
  parent: string | null,
  state: Schema<"Branch">["state"],
  created: string,
  from: Schema<"BranchPoint"> | null,
  expires: string | null = null,
  open = 0,
): Schema<"Branch"> => ({
  id,
  database_id: db,
  name,
  parent_id: parent,
  state,
  is_default: parent === null,
  created_from: from,
  restored_from_backup_id: null,
  created_at: `${created}:00Z`,
  expires_at: expires === null ? null : `${expires}:00Z`,
  // Counted when the world is made.
  child_count: 0,
  connections: { open, limit: CONNECTION_LIMIT },
  revision: 1,
});

type ColumnSeed = readonly [name: string, type: string, nullable?: boolean, fallback?: string];
type IndexSeed = readonly [name: string, method: string, unique?: boolean];
type ConstraintSeed = readonly [name: string, kind: Schema<"TableDetail">["constraints"][number]["kind"], definition: string];

function table(
  schema: string,
  name: string,
  rows: number,
  kilobytes: number,
  comment: string | null,
  columns: readonly ColumnSeed[],
  primary: string,
  indexes: readonly IndexSeed[],
  constraints: readonly ConstraintSeed[],
  row: TableSeed["row"],
): TableSeed {
  return {
    detail: {
      schema,
      name,
      kind: "table",
      row_estimate: rows,
      size_bytes: kilobytes * 1024,
      comment,
      columns: columns.map(([column, type, nullable = false, fallback]) => ({
        name: column,
        type,
        nullable,
        default: fallback ?? null,
        generated: false,
        identity: false,
        comment: null,
      })),
      primary_key: [primary],
      indexes: indexes.map(([index, method, unique = false]) => ({
        name: index,
        unique,
        primary: index.endsWith("_pkey"),
        definition: `CREATE ${unique ? "UNIQUE " : ""}INDEX ${index} ON ${schema}.${name} USING ${method}`,
      })),
      constraints: constraints.map(([constraint, kind, definition]) => ({ name: constraint, kind, definition })),
    },
    row,
    held: 120,
  };
}

const REGIONS = ["north", "south", "east", "west"];
const TIERS = ["free", "free", "pro", "free", "enterprise", "pro"];
const FIRST = ["Ada", "Grace", "Linus", "Margaret", "Dennis", "Barbara", "Ken", "Radia", "Edsger", "Frances", "Alan", "Hedy"];
const LAST = ["Okafor", "Lindqvist", "Marchetti", "Tanaka", "Novak", "Haddad", "Silva", "Brennan", "Kowalski", "Mehta"];
const STATUSES = ["paid", "shipped", "paid", "pending", "shipped", "refunded", "shipped"];
const KINDS = ["page_view", "add_to_cart", "checkout_started", "purchase", "search"];
const CATEGORIES = ["hardware", "apparel", "books", "home"];
const LINES = ["Trail", "Studio", "Field", "Harbor"];
const THINGS = ["Lamp", "Jacket", "Notebook", "Kettle", "Backpack"];

const of = (list: readonly string[], index: number) => list[index % list.length] ?? "";
const two = (value: number) => String(value).padStart(2, "0");
const money = (value: number) => value.toFixed(2);
const stamp = (i: number) =>
  `2026-10-${two(9 - (i % 9))} ${two((i * 7) % 24)}:${two((i * 13) % 60)}:${two((i * 29) % 60)}+00`;

const TABLES: TableSeed[] = [
  table(
    "public",
    "customers",
    12_480,
    2_240,
    "One row per registered customer.",
    [
      ["id", "bigint", false, "nextval('customers_id_seq')"],
      ["email", "text"],
      ["full_name", "text"],
      ["region", "text"],
      ["tier", "text", false, "'free'"],
      ["marketing_opt_in", "boolean", false, "false"],
      ["created_at", "timestamptz", false, "now()"],
    ],
    "id",
    [
      ["customers_pkey", "btree (id)", true],
      ["customers_email_key", "btree (email)", true],
      ["customers_region_idx", "btree (region)"],
    ],
    [
      ["customers_pkey", "primary_key", "PRIMARY KEY (id)"],
      ["customers_email_key", "unique", "UNIQUE (email)"],
      ["customers_tier_check", "check", "CHECK (tier IN ('free','pro','enterprise'))"],
    ],
    (k) => {
      const i = k + 1;
      const first = of(FIRST, i);
      const last = of(LAST, i * 3);
      return [
        String(1000 + i),
        `${first}.${last}${i}@example.com`.toLowerCase(),
        `${first} ${last}`,
        of(REGIONS, i),
        of(TIERS, i),
        String(i % 3 === 0),
        stamp(i),
      ];
    },
  ),
  table(
    "public",
    "orders",
    184_302,
    31_800,
    "Customer orders. Written by the checkout service.",
    [
      ["id", "bigint", false, "nextval('orders_id_seq')"],
      ["customer_id", "bigint"],
      ["status", "text", false, "'pending'"],
      ["amount", "numeric(12,2)"],
      ["currency", "text", false, "'USD'"],
      ["coupon_code", "text", true],
      ["placed_at", "timestamptz", false, "now()"],
      ["shipped_at", "timestamptz", true],
    ],
    "id",
    [
      ["orders_pkey", "btree (id)", true],
      ["orders_customer_id_idx", "btree (customer_id)"],
      ["orders_placed_at_idx", "btree (placed_at DESC)"],
    ],
    [
      ["orders_pkey", "primary_key", "PRIMARY KEY (id)"],
      ["orders_customer_id_fkey", "foreign_key", "FOREIGN KEY (customer_id) REFERENCES customers(id)"],
      ["orders_amount_check", "check", "CHECK (amount >= 0)"],
    ],
    (k) => {
      const i = k + 1;
      const status = of(STATUSES, i);
      return [
        String(184_302 - k),
        String(1000 + ((i * 17) % 60) + 1),
        status,
        money(19 + ((i * 37) % 480) + (i % 100) / 100),
        i % 11 === 0 ? "EUR" : "USD",
        i % 6 === 0 ? "FALL10" : null,
        stamp(i),
        status === "shipped" ? stamp(i + 1) : null,
      ];
    },
  ),
  table(
    "public",
    "order_items",
    512_940,
    58_200,
    null,
    [
      ["id", "bigint"],
      ["order_id", "bigint"],
      ["product_id", "bigint"],
      ["quantity", "integer", false, "1"],
      ["unit_price", "numeric(12,2)"],
    ],
    "id",
    [
      ["order_items_pkey", "btree (id)", true],
      ["order_items_order_id_idx", "btree (order_id)"],
    ],
    [
      ["order_items_pkey", "primary_key", "PRIMARY KEY (id)"],
      ["order_items_order_id_fkey", "foreign_key", "FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE"],
    ],
    (k) => {
      const i = k + 1;
      return [
        String(512_940 - k),
        String(184_302 - Math.floor(k / 3)),
        String(1 + ((i * 7) % 640)),
        String(1 + (i % 4)),
        money(5 + ((i * 53) % 190) + 0.99),
      ];
    },
  ),
  table(
    "public",
    "products",
    640,
    184,
    null,
    [
      ["id", "bigint"],
      ["sku", "text"],
      ["name", "text"],
      ["category", "text"],
      ["price", "numeric(12,2)"],
      ["attributes", "jsonb", true],
      ["active", "boolean", false, "true"],
    ],
    "id",
    [
      ["products_pkey", "btree (id)", true],
      ["products_sku_key", "btree (sku)", true],
    ],
    [
      ["products_pkey", "primary_key", "PRIMARY KEY (id)"],
      ["products_sku_key", "unique", "UNIQUE (sku)"],
    ],
    (k) => {
      const i = k + 1;
      return [
        String(i),
        `SKU-${two(i % 100)}${String.fromCharCode(65 + (i % 26))}${i}`,
        `${of(LINES, i)} ${of(THINGS, i)}`,
        of(CATEGORIES, i),
        money(9 + ((i * 41) % 240) + 0.5),
        i % 5 === 0 ? null : `{"weight_g": ${120 + ((i * 31) % 900)}}`,
        String(i % 9 !== 0),
      ];
    },
  ),
  table(
    "public",
    "events",
    2_840_112,
    412_000,
    "Append-only product analytics events.",
    [
      ["id", "uuid", false, "gen_random_uuid()"],
      ["customer_id", "bigint", true],
      ["kind", "text"],
      ["payload", "jsonb", true],
      ["occurred_at", "timestamptz", false, "now()"],
    ],
    "id",
    [
      ["events_pkey", "btree (id)", true],
      ["events_occurred_at_idx", "brin (occurred_at)"],
    ],
    [["events_pkey", "primary_key", "PRIMARY KEY (id)"]],
    (k) => {
      const i = k + 1;
      return [
        `0192f${two(i % 100)}a-7c${two(i % 90)}-4e1b-9a3d-${String(4_810_000 + i * 977).padStart(12, "0")}`,
        i % 7 === 0 ? null : String(1000 + (i % 60) + 1),
        of(KINDS, i),
        `{"path":"/p/${i}","ms":${40 + ((i * 19) % 900)}}`,
        stamp(i),
      ];
    },
  ),
  table(
    "auth",
    "sessions",
    3_120,
    640,
    null,
    [
      ["token_hash", "bytea"],
      ["customer_id", "bigint"],
      ["expires_at", "timestamptz"],
    ],
    "token_hash",
    [["sessions_pkey", "btree (token_hash)", true]],
    [["sessions_pkey", "primary_key", "PRIMARY KEY (token_hash)"]],
    (k) => {
      const i = k + 1;
      return [`\\x${((i * 2_654_435_761) % 4_294_967_296).toString(16).padStart(8, "0")}`, String(1000 + i), stamp(i)];
    },
  ),
];

const role = (
  name: string,
  access: Schema<"Role">["access"],
  memberOf: string[],
  connections: number,
  more: Partial<Schema<"Role">> = {},
): Schema<"Role"> => ({
  name,
  managed: false,
  login: true,
  access,
  member_of: memberOf,
  superuser: false,
  create_role: false,
  create_database: false,
  replication: false,
  bypass_rls: false,
  connection_limit: null,
  connections,
  ...more,
});

const extension = (
  name: string,
  version: string,
  description: string,
  enabled = false,
  required = false,
): Schema<"Extension"> => ({
  name,
  description,
  default_version: version,
  enabled,
  installed_version: enabled ? version : null,
  schema: enabled ? "public" : null,
  requires: [],
  required,
});

const saved = (id: string, title: string, sql: string): Schema<"SavedQuery"> => ({
  id,
  title,
  sql,
  branch_id: "br_8f2a91c4",
  updated_at: "2026-10-08T15:30:00Z",
  revision: 1,
});

export function sampleSeed(): Seed {
  return {
    projects: [
      project(PROJECT_ID, "sales-analytics", "2026-08-14", { databases: 3, branches: 9 }),
      project("prj_5a90c2d47e1b4f08b6a3d9e2c7f10458", "finance-ops", "2026-07-01", { databases: 1, branches: 2 }),
      project("prj_e83b1f6a0c5d42979d4eb2a6f3c81075", "growth", "2026-09-02", { databases: 1, branches: 1 }),
    ],
    databases: [
      database("db_app", "app", "running", "br_8f2a91c4", 6, 7, "2026-08-14T09:12:00"),
      database("db_billing", "billing", "running", "br_b1000001", 2, 23, "2026-07-02T10:00:00"),
      database("db_scratch", "scratch", "suspended", "br_s1000001", 1, 0, "2026-09-30T13:00:00"),
    ],
    branches: [
      branch("br_8f2a91c4", "db_app", "main", null, "running", "2026-08-14T09:12", null, null, 5),
      branch("br_17c0d2aa", "db_app", "staging", "br_8f2a91c4", "running", "2026-09-21T14:40", HEAD, null, 1),
      branch("br_c93e0b71", "db_app", "feature-loyalty-points", "br_17c0d2aa", "running", "2026-10-07T11:03", HEAD, "2026-10-14T11:03"),
      branch("br_4d7781e0", "db_app", "pr-482", "br_8f2a91c4", "suspended", "2026-10-08T16:22", HEAD, "2026-10-11T16:22"),
      branch("br_a05519fe", "db_app", "restore-oct-06", "br_8f2a91c4", "suspended", "2026-10-06T18:30", {
        kind: "time",
        timestamp: "2026-10-06T17:45:00Z",
      }),
      branch("br_e21b6630", "db_app", "agent-backfill-test", "br_8f2a91c4", "running", "2026-10-09T08:15", HEAD, "2026-10-09T20:15", 1),
      branch("br_b1000001", "db_billing", "main", null, "running", "2026-07-02T10:00", null, null, 23),
      branch("br_b1000002", "db_billing", "reconcile-q3", "br_b1000001", "suspended", "2026-10-01T09:00", {
        kind: "time",
        timestamp: "2026-09-30T23:59:00Z",
      }),
      branch("br_s1000001", "db_scratch", "main", null, "suspended", "2026-09-30T13:00", null),
    ],
    tables: TABLES,
    roles: [
      role("app_owner", "owner", [], 5),
      role("app_rw", "read_write", ["pg_read_all_data", "pg_write_all_data"], 2),
      role("app_readonly", "read", ["pg_read_all_data"], 0),
      role("cloud_admin", null, [], 1, { managed: true, login: false, superuser: true }),
    ],
    extensions: [
      extension("neon", "1.5", "Storage engine integration. Required.", true, true),
      extension("plpgsql", "1.0", "PL/pgSQL procedural language.", true, true),
      extension("pgcrypto", "1.3", "Cryptographic functions.", true),
      extension("pg_stat_statements", "1.11", "Track planning and execution statistics of SQL statements."),
      extension("vector", "0.8.0", "Vector data type and similarity search."),
      extension("postgis", "3.5", "Geographic objects and spatial queries."),
      extension("pg_trgm", "1.6", "Text similarity using trigram matching."),
      extension("uuid-ossp", "1.1", "Generate UUIDs."),
      extension("citext", "1.6", "Case-insensitive text type."),
    ],
    savedQueries: [
      saved(
        "sq_1",
        "Revenue by region",
        "SELECT c.region,\n       sum(o.amount) AS revenue\nFROM orders o\nJOIN customers c ON c.id = o.customer_id\nWHERE o.status <> 'refunded'\nGROUP BY c.region\nORDER BY revenue DESC;",
      ),
      saved(
        "sq_2",
        "Daily orders (30 days)",
        "SELECT date_trunc('day', placed_at) AS day, count(*) AS orders\n  FROM orders\n WHERE placed_at > now() - interval '30 days'\n GROUP BY 1 ORDER BY 1;",
      ),
      saved("sq_3", "Find customer by email", "SELECT * FROM customers WHERE email ILIKE '%' || 'okafor' || '%';"),
      saved(
        "sq_4",
        "Largest tables",
        "SELECT relname, pg_size_pretty(pg_total_relation_size(oid))\n  FROM pg_class WHERE relkind = 'r'\n ORDER BY pg_total_relation_size(oid) DESC LIMIT 10;",
      ),
    ],
  };
}
