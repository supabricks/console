import { expect, expectTypeOf, test, vi } from "vitest";
import type { Call, Reply, Transport } from "../transport/transport";
import { addressOf, createRestClient } from "./client";
import type { Input, OperationId, Output, Schema } from "./client";
import { OPERATIONS } from "./operations";

function client(data: unknown = null) {
  const calls: Call[] = [];
  const transport: Transport = {
    profile: "local",
    request: vi.fn(async (call: Call) => {
      calls.push(call);
      return { status: 200, data, etag: null, retryAfterMs: null } as Reply<never>;
    }),
    onSessionLost: () => () => {},
  };
  return { calls, rest: createRestClient(transport) };
}

test("an operation is called by its id, at the address and with the method the specification gives it", async () => {
  const { calls, rest } = client({ version: "0.1.0", api_version: "v1", profile: "local", schema_version: 71 });
  const reply = await rest.call("getServerVersion");
  expect(calls).toEqual([
    {
      surface: "rest",
      method: "GET",
      path: "/server/version",
      query: undefined,
      idempotencyKey: undefined,
      ifMatch: undefined,
      signal: undefined,
      deadlineMs: undefined,
    },
  ]);
  expect(reply.data.profile).toBe("local");
});

test("the names in a path are filled in, each escaped", async () => {
  const { calls, rest } = client();
  await rest.call("getTable", {
    path: { project: "prj_1", database: "db_1", branch: "br_1", schema: "public", table: "orders/2026 q1" },
  });
  expect(calls[0]).toMatchObject({
    method: "GET",
    path: "/projects/prj_1/databases/db_1/branches/br_1/tables/public/orders%2F2026%20q1",
  });
});

test("the query, the body, the key and the revision go to the transport as they are", async () => {
  const { calls, rest } = client();
  const gone = new AbortController();
  await rest.call("listDatabases", { path: { project: "prj_1" }, query: { limit: 20 }, signal: gone.signal });
  expect(calls[0]).toMatchObject({ path: "/projects/prj_1/databases", query: { limit: 20 }, signal: gone.signal });
  expect(calls[0]).not.toHaveProperty("body");

  await rest.call("createDatabase", {
    path: { project: "prj_1" },
    idempotencyKey: "key-12345678",
    body: { name: "reporting" },
  });
  expect(calls[1]).toMatchObject({
    method: "POST",
    path: "/projects/prj_1/databases",
    idempotencyKey: "key-12345678",
    body: { name: "reporting" },
  });

  await rest.call("updateDatabase", {
    path: { project: "prj_1", database: "db_1" },
    ifMatch: '"3"',
    body: { name: "orders" },
    deadlineMs: 5000,
  });
  expect(calls[2]).toMatchObject({ method: "PATCH", ifMatch: '"3"', deadlineMs: 5000 });
});

test("a name missing from a path is a fault of the caller, found before anything is sent", () => {
  const { calls, rest } = client();
  expect(() =>
    // @ts-expect-error The database is required.
    rest.call("getDatabase", { path: { project: "prj_1" } }),
  ).toThrow('getDatabase needs "database" in its path');
  expect(() => addressOf("getDatabase", { project: "prj_1", database: "" })).toThrow("database");
  expect(calls).toHaveLength(0);
});

test("an operation the platform does not serve yet cannot be called", () => {
  const { calls, rest } = client();
  expect(OPERATIONS.getProjectMap.served).toBe(false);
  expect(() =>
    // @ts-expect-error Described in the specification, not served at the pinned commit.
    rest.call("getProjectMap", { path: { project: "prj_1" } }),
  ).toThrow("getProjectMap is not served");
  expect(calls).toHaveLength(0);
});

test("the types of a call are the specification's", () => {
  // Nothing required: the id alone.
  expectTypeOf<Input<"getServerVersion">>().toEqualTypeOf<{
    readonly signal?: AbortSignal | undefined;
    readonly deadlineMs?: number | undefined;
  }>();
  // A path that is required and a query that is not.
  expectTypeOf<Input<"listDatabases">>().toHaveProperty("path").toEqualTypeOf<{ project: string }>();
  expectTypeOf<Input<"listDatabases">["query"]>().toMatchTypeOf<{ limit?: number; cursor?: string } | undefined>();
  // The key where the specification requires one, the revision where it does.
  expectTypeOf<Input<"createDatabase">>().toHaveProperty("idempotencyKey").toEqualTypeOf<string>();
  expectTypeOf<Input<"createDatabase">>().toHaveProperty("body").toEqualTypeOf<Schema<"DatabaseCreate">>();
  expectTypeOf<Input<"deleteDatabase">>().toHaveProperty("ifMatch").toEqualTypeOf<string>();
  expectTypeOf<Input<"getDatabase">>().not.toHaveProperty("idempotencyKey");
  expectTypeOf<Input<"getDatabase">>().not.toHaveProperty("body");
  // What comes back.
  expectTypeOf<Output<"getDatabase">>().toEqualTypeOf<Schema<"Database">>();
  expectTypeOf<Output<"createDatabase">>().toEqualTypeOf<Schema<"Operation">>();
  expectTypeOf<Output<"listDatabases">>().toHaveProperty("items").toEqualTypeOf<Schema<"Database">[]>();
  // The upload's body is a file, and is not this client's to send.
  expectTypeOf<"uploadImportSource">().not.toMatchTypeOf<OperationId>();
  expectTypeOf<"getProjectMap">().not.toMatchTypeOf<OperationId>();
  expectTypeOf<"listProjects">().toMatchTypeOf<OperationId>();
});

test("the table has every operation once, and each address starts under the API's root", () => {
  const all = Object.entries(OPERATIONS);
  expect(all.length).toBeGreaterThan(90);
  const places = new Set(all.map(([, each]) => `${each.method} ${each.path}`));
  expect(places.size).toBe(all.length);
  for (const [, each] of all) expect(each.path.startsWith("/")).toBe(true);
});
