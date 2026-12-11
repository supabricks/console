// Builds one variant of the console into a directory of its own, with its
// manifest, without touching dist/ or build/console-source.json. Tests use it
// to build the new console, which the default build does not contain.
//
//   node scripts/build-variant.mjs current|cutover1|new <directory>
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));

export function buildVariant(apps, directory) {
  const out = resolve(directory);
  execFileSync(
    process.execPath,
    [join(root, "node_modules/vite/bin/vite.js"), "build", "--outDir", out, "--emptyOutDir", "--logLevel", "warn"],
    { cwd: root, env: { ...process.env, CONSOLE_APPS: apps }, stdio: "inherit" },
  );
  const files = {};
  const visit = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) visit(path);
      else
        files[relative(out, path).split(sep).join("/")] = createHash("sha256")
          .update(readFileSync(path))
          .digest("hex");
    }
  };
  visit(out);
  writeFileSync(
    join(out, "console.json"),
    JSON.stringify({ api_version: 1, files }, null, 2) + "\n",
  );
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [apps, directory] = process.argv.slice(2);
  if (!apps || !directory) {
    console.error(
      "usage: node scripts/build-variant.mjs current|cutover1|new <directory>",
    );
    process.exit(2);
  }
  const out = buildVariant(apps, directory);
  console.log(`${apps}: ${out}`);
}
