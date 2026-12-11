// Checks that every package the console ships has a licence notice the
// platform's release assembly can copy. The rule is the one in
// install/native/assemble.py in supabricks/platform: each package in
// package-lock.json that is not a development dependency, and Vite, must
// either carry a licence file of its own or have a reviewed text recorded in
// licenses/index.json with the same version and SHA-256.
//
//   node scripts/check-licenses.mjs [repository root]
//
// Needs node_modules, so run it after npm ci.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const NOTICE = ["license", "notice", "copying", "copyright"];

export function checkLicenses(root) {
  const errors = [];
  const lock = JSON.parse(
    readFileSync(join(root, "package-lock.json"), "utf8"),
  );
  const index = JSON.parse(
    readFileSync(join(root, "licenses/index.json"), "utf8"),
  );
  let shipped = 0;
  let recorded = 0;
  for (const [relative, entry] of Object.entries(lock.packages)) {
    if (!relative || (entry.dev && relative !== "node_modules/vite")) continue;
    shipped++;
    const directory = join(root, relative);
    if (!existsSync(directory)) {
      errors.push(`${relative}: not installed`);
      continue;
    }
    const own = readdirSync(directory).some((name) =>
      NOTICE.some((prefix) => name.toLowerCase().startsWith(prefix)),
    );
    if (own) continue;
    recorded++;
    const record = index[relative];
    if (!record) {
      errors.push(
        `${relative}: no licence file in the package and no entry in licenses/index.json`,
      );
    } else if (record.version !== entry.version) {
      errors.push(
        `${relative}: licenses/index.json records version ${record.version}, the lock has ${entry.version}`,
      );
    } else if (!existsSync(join(root, "licenses", record.file))) {
      errors.push(`${relative}: licenses/${record.file} is missing`);
    } else if (
      createHash("sha256")
        .update(readFileSync(join(root, "licenses", record.file)))
        .digest("hex") !== record.sha256
    ) {
      errors.push(
        `${relative}: licenses/${record.file} does not match its recorded SHA-256`,
      );
    }
  }
  return { errors, shipped, recorded };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const root = process.argv[2] ?? fileURLToPath(new URL("../", import.meta.url));
  const result = checkLicenses(root);
  console.log(
    `${result.shipped} shipped packages; ${result.recorded} rely on a text in licenses/`,
  );
  for (const error of result.errors) console.log(`error: ${error}`);
  console.log(
    result.errors.length
      ? `Release assembly would refuse this: ${result.errors.length} package(s) without a usable notice`
      : "Every shipped package has a licence notice",
  );
  process.exit(result.errors.length ? 1 : 0);
}
