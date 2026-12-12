// Tests for api-types.mjs.
//
//   node --test scripts/api-types.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import {
  boundsOf,
  copiedFiles,
  copyProblems,
  generate,
  generatedProblems,
  operationsOf,
  operationsSource,
  remoteProblems,
} from "./api-types.mjs";

const SPEC = {
  "openapi.yaml": `openapi: 3.1.0
info: { title: Test, version: 1.0.0 }
paths:
  /things: { $ref: './domains/things/paths.yaml#/things' }
  /things/{thing}: { $ref: './domains/things/paths.yaml#/thing' }
  /server/version: { $ref: './domains/server/paths.yaml#/serverVersion' }
`,
  "status.yaml": `domains:
  things: { stage: complete }
  server: { stage: draft }
operations:
  deleteThing: { stage: deferred, issue: 1 }
  getServerVersion: { stage: implemented }
`,
  "domains/things/paths.yaml": `things:
  get:
    operationId: listThings
    x-required-role: viewer
    responses:
      '200':
        description: The things.
        content:
          application/json:
            schema: { $ref: './schemas.yaml#/ThingPage' }
  post:
    operationId: createThing
    x-profiles: [local]
    x-required-role: editor
    requestBody:
      required: true
      content:
        application/json:
          schema: { $ref: './schemas.yaml#/Thing' }
    responses:
      '201':
        description: Made.
        content:
          application/json:
            schema: { $ref: './schemas.yaml#/Thing' }
thing:
  delete:
    operationId: deleteThing
    parameters:
      - { name: thing, in: path, required: true, schema: { type: string } }
    responses:
      '204': { description: Gone. }
`,
  "domains/things/schemas.yaml": `Thing:
  type: object
  required: [name]
  properties:
    name: { type: string }
ThingPage:
  type: object
  required: [items]
  properties:
    items: { type: array, items: { $ref: '#/Thing' } }
`,
  "domains/server/paths.yaml": `serverVersion:
  get:
    operationId: getServerVersion
    responses:
      '200':
        description: The version.
        content:
          application/json:
            schema: { type: object, properties: { version: { type: string } } }
`,
};

const digest = (text) => createHash("sha256").update(text).digest("hex");

// A repository with a copy of a small specification, pinned.
function repository(files = SPEC) {
  const root = mkdtempSync(join(tmpdir(), "api-types-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, "platform-api", path)), { recursive: true });
    writeFileSync(join(root, "platform-api", path), text);
  }
  const pin = {
    repository: "example/platform",
    commit: "0123456789abcdef0123456789abcdef01234567",
    files: Object.fromEntries(Object.entries(files).map(([path, text]) => [path, digest(text)])),
  };
  writeFileSync(join(root, "platform-api/PIN.json"), JSON.stringify(pin));
  return root;
}

const using = async (root, run) => {
  try {
    await run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

test("every operation is found with its place, its domain, its profiles and its role", () =>
  using(repository(), (root) => {
    assert.deepEqual(operationsOf(root), {
      listThings: {
        method: "GET",
        path: "/things",
        domain: "things",
        served: true,
        profiles: ["local", "governed"],
        role: "viewer",
      },
      createThing: { method: "POST", path: "/things", domain: "things", served: true, profiles: ["local"], role: "editor" },
      deleteThing: {
        method: "DELETE",
        path: "/things/{thing}",
        domain: "things",
        served: false,
        profiles: ["local", "governed"],
        role: "any",
      },
      getServerVersion: {
        method: "GET",
        path: "/server/version",
        domain: "server",
        served: true,
        profiles: ["local", "governed"],
        role: "any",
      },
    });
  }));

test("an operation's own stage is taken over its domain's, both ways", () =>
  using(repository(), (root) => {
    const operations = operationsOf(root);
    // Deferred in a complete domain; implemented in a draft one.
    assert.equal(operations.deleteThing.served, false);
    assert.equal(operations.getServerVersion.served, true);
  }));

test("the table is written in the order of the ids, and names the commit", () =>
  using(repository(), (root) => {
    const source = operationsSource(root);
    assert.match(source, /example\/platform at 0123456789abcdef0123456789abcdef01234567/);
    const ids = [...source.matchAll(/^ {2}(\w+): \{/gm)].map((found) => found[1]);
    assert.deepEqual(ids, ["createThing", "deleteThing", "getServerVersion", "listThings"]);
  }));

test("a copy as it was pinned has nothing wrong with it", () =>
  using(repository(), (root) => {
    assert.deepEqual(copyProblems(root), []);
    assert.equal(Object.keys(copiedFiles(root)).length, 5);
  }));

test("a file changed, a file missing and a file added are each said", () =>
  using(repository(), (root) => {
    writeFileSync(join(root, "platform-api/status.yaml"), `${SPEC["status.yaml"]}# edited\n`);
    rmSync(join(root, "platform-api/domains/server/paths.yaml"));
    writeFileSync(join(root, "platform-api/domains/things/extra.yaml"), "x: 1\n");
    assert.deepEqual(copyProblems(root).sort(), [
      "platform-api/domains/server/paths.yaml is missing",
      "platform-api/domains/things/extra.yaml is not in the pin",
      "platform-api/openapi.yaml refers to domains/server/paths.yaml, which is not in the copy",
      "platform-api/status.yaml has been changed since it was copied",
    ]);
  }));

test("a reference to a file that was never copied is said, though the pin agrees with the copy", () => {
  const files = { ...SPEC };
  delete files["domains/things/schemas.yaml"];
  return using(repository(files), (root) => {
    assert.deepEqual(copyProblems(root), [
      "platform-api/domains/things/paths.yaml refers to domains/things/schemas.yaml, which is not in the copy",
    ]);
  });
});

test("what is generated is current after it is written, and stale after either side changes", () =>
  using(repository(), async (root) => {
    assert.deepEqual(await generatedProblems(root), [
      "src/api/rest/schema.ts is missing: run npm run api:generate",
      "src/api/rest/operations.ts is missing: run npm run api:generate",
      "src/api/rest/bounds.ts is missing: run npm run api:generate",
    ]);
    await generate(root);
    assert.deepEqual(await generatedProblems(root), []);
    const schema = readFileSync(join(root, "src/api/rest/schema.ts"), "utf8");
    assert.match(schema, /^\/\/ Generated by scripts\/api-types\.mjs/);
    assert.match(schema, /export interface operations \{/);
    assert.match(schema, /createThing: \{/);

    // Edited by hand.
    writeFileSync(join(root, "src/api/rest/operations.ts"), "export const OPERATIONS = {} as const;\n");
    assert.deepEqual(await generatedProblems(root), [
      "src/api/rest/operations.ts is not what platform-api/ generates: run npm run api:generate",
    ]);
    await generate(root);

    // The specification moved on and nothing was generated again.
    writeFileSync(
      join(root, "platform-api/domains/things/schemas.yaml"),
      SPEC["domains/things/schemas.yaml"].replace("name: { type: string }", "name: { type: string }\n    size: { type: integer }"),
    );
    assert.deepEqual(await generatedProblems(root), [
      "src/api/rest/schema.ts is not what platform-api/ generates: run npm run api:generate",
    ]);
  }));

test("the bounds on values are found by where they are, with their defaults", () => {
  const files = {
    ...SPEC,
    "domains/things/schemas.yaml": `ThingName:
  type: string
  pattern: '^[a-z]+$'
  maxLength: 8
Thing:
  type: object
  properties:
    name: { $ref: '#/ThingName' }
    count: { type: integer, minimum: 0 }
    size: { type: integer, minimum: 1, maximum: 9, default: 3 }
    flag: { type: boolean, default: true }
    tags: { type: array, maxItems: 4, items: { type: string, maxLength: 16 } }
    every:
      oneOf:
        - { type: integer, minimum: 1, maximum: 168 }
        - { type: 'null' }
ThingPage:
  allOf:
    - type: object
      properties:
        limit: { type: integer, minimum: 1, maximum: 200, default: 50 }
`,
    "shared/parameters.yaml": `Limit:
  name: limit
  in: query
  schema: { type: integer, minimum: 1, maximum: 200, default: 50 }
Cursor:
  name: cursor
  in: query
  schema: { type: string }
`,
  };
  return using(repository(files), async (root) => {
    assert.deepEqual(boundsOf(root), {
      ThingName: { pattern: "^[a-z]+$", maxLength: 8 },
      // A count that only cannot be negative, and a default alone, bound nothing.
      "Thing.size": { minimum: 1, maximum: 9, default: 3 },
      "Thing.tags": { maxItems: 4 },
      "Thing.tags[]": { maxLength: 16 },
      "Thing.every": { minimum: 1, maximum: 168 },
      "ThingPage.limit": { minimum: 1, maximum: 200, default: 50 },
      "parameter.Limit": { minimum: 1, maximum: 200, default: 50 },
    });
    await generate(root);
    const source = readFileSync(join(root, "src/api/rest/bounds.ts"), "utf8");
    assert.match(source, /^\/\/ Generated by scripts\/api-types\.mjs/);
    assert.match(source, /  "Thing\.size": \{ minimum: 1, maximum: 9, default: 3 \},\n/);
    assert.match(source, /  "ThingName": \{ pattern: "\^\[a-z\]\+\$", maxLength: 8 \},\n/);
  });
});

test("the copy is compared with the platform's files at the pinned commit", () =>
  using(repository(), async (root) => {
    const asked = [];
    const same = async (path) => {
      asked.push(path);
      return Buffer.from(SPEC[path]);
    };
    assert.deepEqual(await remoteProblems(root, same), []);
    assert.deepEqual(asked.sort(), Object.keys(SPEC).sort());

    const moved = async (path) =>
      path === "status.yaml" ? Buffer.from("domains: {}\n") : path === "openapi.yaml" ? null : Buffer.from(SPEC[path]);
    assert.deepEqual((await remoteProblems(root, moved)).sort(), [
      "example/platform has no api/openapi.yaml at 0123456789abcdef0123456789abcdef01234567",
      "platform-api/status.yaml is not example/platform's at 0123456789abcdef0123456789abcdef01234567",
    ]);
  }));
