// Checks that imports between the folders of src follow the layers described
// in src/README.md. Every import is resolved to a file first, so a relative
// path and the "@/" alias are treated alike, and type-only imports count.
//
//   node scripts/check-boundaries.mjs [repository root]
//
// Exits with status 1 when an import crosses a boundary.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import ts from "typescript";

// What each layer may import. Anything outside src (a package) is not checked.
export const MAY_IMPORT = {
  lib: ["lib"],
  ui: ["ui", "lib"],
  components: ["components", "ui", "lib"],
  api: ["api", "lib"],
  features: ["features", "components", "ui", "api", "lib"],
  app: ["app", "features", "components", "ui", "api", "lib"],
  // Test support. Only a test or a catalogue story may import it.
  test: ["test", "app", "features", "components", "ui", "api", "lib"],
  // The current console and the new one share nothing.
  legacy: ["legacy"],
  // The start-up script loads one console or the other.
  boot: ["app", "legacy"],
};

// A test or a catalogue story. It follows the layer of its folder and may
// also import the test support.
const TEST_FILE = /\.(test|stories)\.(ts|tsx)$/;

// The layer of a path relative to src, and for a feature its domain.
export function layerOf(path) {
  const parts = path.split("/");
  if (parts.length === 1) return { layer: path === "boot.ts" ? "boot" : null };
  return {
    layer: parts[0] in MAY_IMPORT && parts[0] !== "boot" ? parts[0] : null,
    domain: parts[0] === "features" && parts.length > 2 ? parts[1] : undefined,
  };
}

// Why a file may not import another, or null when it may.
export function refusal(from, to) {
  const a = layerOf(from);
  const b = layerOf(to);
  if (!a.layer) return null;
  if (!b.layer) return `${to} is in no layer`;
  if (b.layer === "test" && TEST_FILE.test(from)) return null;
  if (!MAY_IMPORT[a.layer].includes(b.layer))
    return `${a.layer} may import only ${MAY_IMPORT[a.layer].join(", ")}`;
  if (a.layer === "features" && b.layer === "features" && a.domain !== b.domain) {
    // A component that a second feature needs moves down to components, or to
    // features/shared when it has product vocabulary.
    if (b.domain !== "shared")
      return `a feature may import another feature only through features/shared`;
  }
  return null;
}

const SOURCE = /\.(ts|tsx|mts|cts)$/;

export function checkBoundaries(root) {
  const src = join(root, "src");
  const files = [];
  const visit = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) visit(path);
      else if (SOURCE.test(name)) files.push(path);
    }
  };
  visit(src);

  // Resolve as the new console's type-check does, so "@/" means src.
  const config = join(root, "tsconfig.app.json");
  const options = existsSync(config)
    ? ts.parseJsonConfigFileContent(
        ts.readConfigFile(config, ts.sys.readFile).config,
        ts.sys,
        root,
      ).options
    : { moduleResolution: ts.ModuleResolutionKind.Bundler };
  const within = (path) => {
    const rel = relative(src, path);
    return rel.startsWith("..") ? null : rel.split(sep).join("/");
  };
  const target = (specifier, file) => {
    const found = ts.resolveModuleName(specifier, file, options, ts.sys)
      .resolvedModule?.resolvedFileName;
    if (found) return found;
    // A stylesheet or another file TypeScript has no types for.
    if (specifier.startsWith(".")) return resolve(dirname(file), specifier);
    if (specifier.startsWith("@/")) return join(src, specifier.slice(2));
    return null;
  };

  const errors = [];
  let imports = 0;
  for (const file of files) {
    const from = within(file);
    if (!layerOf(from).layer && !from.endsWith(".d.ts"))
      errors.push(`src/${from}: is in no layer; see src/README.md`);
    const { importedFiles } = ts.preProcessFile(
      readFileSync(file, "utf8"),
      true,
      true,
    );
    for (const { fileName: specifier } of importedFiles) {
      const resolved = target(specifier, file);
      const to = resolved && !resolved.includes("/node_modules/") && within(resolved);
      if (!to) continue;
      imports++;
      const why = refusal(from, to);
      if (why)
        errors.push(`src/${from} imports "${specifier}" (src/${to}): ${why}`);
    }
  }
  return { errors, files: files.length, imports };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = process.argv[2] ?? fileURLToPath(new URL("../", import.meta.url));
  const result = checkBoundaries(root);
  console.log(
    `${result.files} source files; ${result.imports} imports within src`,
  );
  for (const error of result.errors) console.log(`error: ${error}`);
  console.log(
    result.errors.length
      ? `${result.errors.length} import(s) cross a layer boundary`
      : "Every import follows the layers",
  );
  process.exit(result.errors.length ? 1 : 0);
}
