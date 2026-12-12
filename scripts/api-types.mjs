// The console's copy of the platform's API specification, and the types and
// the table of operations generated from it.
//
// platform-api/ holds the specification's files as they are at one commit of
// the platform, which platform-api/PIN.json names with a digest of each file.
// src/api/rest/schema.ts and src/api/rest/operations.ts are generated from
// those files and checked in, and so is src/api/rest/bounds.ts, the limits the
// specification puts on values.
//
//   node scripts/api-types.mjs check            the copy is whole and unedited, and what is generated is current
//   node scripts/api-types.mjs check --remote   also: the copy is what the platform has at the pinned commit (needs the network)
//   node scripts/api-types.mjs generate         write what is generated again
//   node scripts/api-types.mjs sync <platform checkout> [commit]
//                                               copy the specification at the pinned commit, or pin another, and generate
//
// Exits with status 1 when a check fails.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "yaml";

export const COPY = "platform-api";
export const PIN = "platform-api/PIN.json";
export const SCHEMA = "src/api/rest/schema.ts";
export const OPERATIONS = "src/api/rest/operations.ts";
export const BOUNDS = "src/api/rest/bounds.ts";

// What of the platform's api/ folder is copied: the document, what it refers
// to, and the stage of each operation.
const COPIED = ["api/openapi.yaml", "api/status.yaml", "api/shared", "api/domains"];

// What the copy's folder holds that is the console's own.
const OWN = ["PIN.json", "README.md"];

const METHODS = ["get", "post", "put", "patch", "delete"];
// The server routes an operation only at these stages.
const SERVED = ["implemented", "complete"];

const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");

// Every file under a folder, as paths relative to it with forward slashes.
function filesUnder(folder, inside = "") {
  const found = [];
  for (const name of readdirSync(join(folder, inside)).sort()) {
    const path = inside ? `${inside}/${name}` : name;
    if (statSync(join(folder, path)).isDirectory()) found.push(...filesUnder(folder, path));
    else found.push(path);
  }
  return found;
}

// The specification's files in the copy, with their digests. The pin and the
// folder's README are not among them.
export function copiedFiles(root) {
  const folder = join(root, COPY);
  const files = {};
  for (const path of filesUnder(folder))
    if (!OWN.includes(path)) files[path] = digest(readFileSync(join(folder, path)));
  return files;
}

export function readPin(root) {
  return JSON.parse(readFileSync(join(root, PIN), "utf8"));
}

// Why the copy is not what the pin says it is. Empty when it is.
export function copyProblems(root) {
  const pin = readPin(root);
  const have = copiedFiles(root);
  const problems = [];
  for (const [path, expected] of Object.entries(pin.files)) {
    if (!(path in have)) problems.push(`${COPY}/${path} is missing`);
    else if (have[path] !== expected) problems.push(`${COPY}/${path} has been changed since it was copied`);
  }
  for (const path of Object.keys(have))
    if (!(path in pin.files)) problems.push(`${COPY}/${path} is not in the pin`);
  // Every file the specification refers to is in the copy.
  for (const path of Object.keys(have)) {
    if (!path.endsWith(".yaml")) continue;
    const text = readFileSync(join(root, COPY, path), "utf8");
    const absent = new Set();
    for (const [, target] of text.matchAll(/\$ref:\s*['"]?([^'"#\s}]+)#/g)) {
      const file = posix.normalize(posix.join(posix.dirname(path), target));
      if (!(file in have)) absent.add(file);
    }
    for (const file of absent) problems.push(`${COPY}/${path} refers to ${file}, which is not in the copy`);
  }
  return problems;
}

// The operations of the specification, by their id: where each is, and what
// the specification and the status file say of it.
export function operationsOf(root) {
  const folder = join(root, COPY);
  const read = (path) => parse(readFileSync(join(folder, path), "utf8"));
  const document = read("openapi.yaml");
  const status = read("status.yaml");
  const loaded = new Map();
  const operations = {};
  for (const [path, item] of Object.entries(document.paths)) {
    const [file, key] = String(item.$ref).split("#/");
    const source = posix.normalize(file);
    if (!loaded.has(source)) loaded.set(source, read(source));
    const pathItem = loaded.get(source)[key];
    if (!pathItem) throw new Error(`${path}: ${item.$ref} is not in the copy`);
    // domains/<domain>/paths.yaml
    const domain = source.split("/")[1];
    for (const method of METHODS) {
      const operation = pathItem[method];
      if (!operation) continue;
      const id = operation.operationId;
      if (!id) throw new Error(`${method.toUpperCase()} ${path} has no operationId`);
      if (id in operations) throw new Error(`Two operations are called ${id}`);
      const stage = status.operations?.[id]?.stage ?? status.domains?.[domain]?.stage;
      if (!stage) throw new Error(`${id}: the status file has no stage for the domain ${domain}`);
      operations[id] = {
        method: method.toUpperCase(),
        path,
        domain,
        served: SERVED.includes(stage),
        // Left out of the specification, an operation is in both profiles.
        profiles: operation["x-profiles"] ?? ["local", "governed"],
        role: operation["x-required-role"] ?? "any",
      };
    }
  }
  return operations;
}

const header = (pin) =>
  `// Generated by scripts/api-types.mjs from ${COPY}/, which is the API specification of\n` +
  `// ${pin.repository} at ${pin.commit}.\n` +
  "// Do not edit. To change it, move the pin: see platform-api/README.md.\n";

export function operationsSource(root) {
  const pin = readPin(root);
  const operations = operationsOf(root);
  const lines = Object.keys(operations)
    .sort()
    .map((id) => {
      const { method, path, domain, served, profiles, role } = operations[id];
      return `  ${id}: { method: ${JSON.stringify(method)}, path: ${JSON.stringify(path)}, domain: ${JSON.stringify(domain)}, served: ${served}, profiles: ${JSON.stringify(profiles)}, role: ${JSON.stringify(role)} },`;
    });
  return (
    header(pin) +
    "\n" +
    "// Every operation of the specification: where it is, whether the platform\n" +
    "// serves it at this commit, the profiles it is in, and the least role a\n" +
    "// governed caller needs.\n" +
    "export const OPERATIONS = {\n" +
    lines.join("\n") +
    "\n} as const;\n"
  );
}

// What bounds a value: its pattern, its length, its range, how many of it.
const BOUNDING = ["pattern", "minLength", "maxLength", "minimum", "maximum", "minItems", "maxItems"];

// The bounds the specification puts on values, by where they are: a schema's
// name, then the properties down to the value ("StatementRun.max_rows"), with
// "[]" for the items of an array. A parameter that is shared is under
// "parameter." and its name. The default is given with them.
export function boundsOf(root) {
  const folder = join(root, COPY);
  const bounds = {};
  const walk = (node, name) => {
    if (Array.isArray(node)) return node.forEach((each) => walk(each, name));
    if (node === null || typeof node !== "object") return;
    const stated = {};
    for (const key of [...BOUNDING, "default"])
      if (key in node && (node[key] === null || typeof node[key] !== "object")) stated[key] = node[key];
    // A count that only cannot be negative is not a limit anyone is shown.
    const bounded = BOUNDING.some((key) => key in stated && !(key === "minimum" && stated[key] === 0));
    if (bounded && !(name in bounds)) bounds[name] = stated;
    for (const [property, child] of Object.entries(node.properties ?? {})) walk(child, `${name}.${property}`);
    if (node.items) walk(node.items, `${name}[]`);
    for (const key of ["allOf", "anyOf", "oneOf"]) walk(node[key], name);
  };
  for (const path of filesUnder(folder)) {
    const shared = path.endsWith("parameters.yaml");
    if (!shared && !path.endsWith("schemas.yaml")) continue;
    const named = parse(readFileSync(join(folder, path), "utf8")) ?? {};
    for (const [name, value] of Object.entries(named))
      if (shared) walk(value?.schema, `parameter.${name}`);
      else walk(value, name);
  }
  return bounds;
}

export function boundsSource(root) {
  const bounds = boundsOf(root);
  const lines = Object.keys(bounds)
    .sort()
    .map((name) => {
      const stated = Object.entries(bounds[name]).map(([key, value]) => `${key}: ${JSON.stringify(value)}`);
      return `  ${JSON.stringify(name)}: { ${stated.join(", ")} },`;
    });
  return (
    header(readPin(root)) +
    "\n" +
    "// The bounds the specification puts on values: patterns, lengths, ranges and\n" +
    "// counts, with the default where there is one. The console's own limits and\n" +
    "// name rules are tested against these.\n" +
    "export const BOUNDS = {\n" +
    lines.join("\n") +
    "\n} as const;\n"
  );
}

export async function schemaSource(root) {
  const { default: openapiTS, astToString } = await import("openapi-typescript");
  const ast = await openapiTS(pathToFileURL(join(root, COPY, "openapi.yaml")), { silent: true });
  return header(readPin(root)) + "\n" + astToString(ast);
}

export async function generated(root) {
  return {
    [SCHEMA]: await schemaSource(root),
    [OPERATIONS]: operationsSource(root),
    [BOUNDS]: boundsSource(root),
  };
}

export async function generate(root) {
  for (const [path, source] of Object.entries(await generated(root))) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), source);
  }
}

// Why what is generated is not current. Empty when it is.
export async function generatedProblems(root) {
  const problems = [];
  for (const [path, source] of Object.entries(await generated(root))) {
    const file = join(root, path);
    if (!existsSync(file)) problems.push(`${path} is missing: run npm run api:generate`);
    else if (readFileSync(file, "utf8") !== source)
      problems.push(`${path} is not what ${COPY}/ generates: run npm run api:generate`);
  }
  return problems;
}

// Why the copy is not what the platform has at the pinned commit. `fetchFile`
// is given a path under the platform's api/ folder and resolves with its
// bytes, or with null when there is no such file.
export async function remoteProblems(root, fetchFile) {
  const pin = readPin(root);
  const problems = [];
  for (const [path, expected] of Object.entries(pin.files)) {
    const bytes = await fetchFile(path);
    if (bytes === null) problems.push(`${pin.repository} has no api/${path} at ${pin.commit}`);
    else if (digest(bytes) !== expected)
      problems.push(`${COPY}/${path} is not ${pin.repository}'s at ${pin.commit}`);
  }
  return problems;
}

// Copies the specification out of a checkout of the platform at a commit,
// whatever the checkout has checked out, and pins it.
export function sync(root, checkout, commit) {
  const pin = existsSync(join(root, PIN)) ? readPin(root) : { repository: "supabricks/platform" };
  const sha = execFileSync("git", ["-C", checkout, "rev-parse", "--verify", `${commit ?? pin.commit}^{commit}`], {
    encoding: "utf8",
  }).trim();
  const folder = join(root, COPY);
  const kept = OWN.filter((name) => name !== "PIN.json" && existsSync(join(folder, name)));
  const keep = Object.fromEntries(kept.map((name) => [name, readFileSync(join(folder, name))]));
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  const archive = execFileSync("git", ["-C", checkout, "archive", sha, ...COPIED], { maxBuffer: 64 * 1024 * 1024 });
  execFileSync("tar", ["-x", "-C", folder, "--strip-components=1"], { input: archive });
  for (const [name, bytes] of Object.entries(keep)) writeFileSync(join(folder, name), bytes);
  const files = copiedFiles(root);
  writeFileSync(
    join(root, PIN),
    `${JSON.stringify({ repository: pin.repository, commit: sha, files }, null, 2)}\n`,
  );
  return sha;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const [command, ...rest] = process.argv.slice(2);
  if (command === "generate") {
    await generate(root);
    console.log(`Wrote ${SCHEMA}, ${OPERATIONS} and ${BOUNDS}`);
  } else if (command === "sync") {
    const [checkout, commit] = rest;
    if (!checkout) {
      console.error("usage: node scripts/api-types.mjs sync <platform checkout> [commit]");
      process.exit(2);
    }
    const sha = sync(root, checkout, commit);
    await generate(root);
    console.log(`Copied the specification at ${sha} and wrote what it generates`);
  } else if (command === "check") {
    const problems = [...copyProblems(root)];
    if (problems.length === 0) problems.push(...(await generatedProblems(root)));
    if (problems.length === 0 && rest.includes("--remote")) {
      const pin = readPin(root);
      problems.push(
        ...(await remoteProblems(root, async (path) => {
          const reply = await fetch(
            `https://raw.githubusercontent.com/${pin.repository}/${pin.commit}/api/${path}`,
          );
          if (reply.status === 404) return null;
          if (!reply.ok) throw new Error(`${reply.status} for api/${path}`);
          return Buffer.from(await reply.arrayBuffer());
        })),
      );
    }
    for (const problem of problems) console.error(problem);
    if (problems.length > 0) process.exit(1);
    const pin = readPin(root);
    const operations = Object.values(operationsOf(root));
    console.log(
      `${Object.keys(pin.files).length} files of ${pin.repository} at ${pin.commit.slice(0, 12)}; ` +
        `${operations.length} operations, ${operations.filter((each) => each.served).length} served`,
    );
  } else {
    console.error("usage: node scripts/api-types.mjs check [--remote] | generate | sync <platform checkout> [commit]");
    process.exit(2);
  }
}
