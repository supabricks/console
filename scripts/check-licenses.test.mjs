// Tests for check-licenses.mjs.
//
//   node --test scripts/check-licenses.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { checkLicenses } from "./check-licenses.mjs";

const TEXT = "Permission is hereby granted";
const SHA = createHash("sha256").update(TEXT).digest("hex");

// A repository with four packages: one with its own licence file, one that
// relies on licenses/index.json, one development dependency, and Vite.
function repository({ index, lock, absent, text = TEXT, vite = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), "check-licenses-"));
  const packages = {
    "": { name: "fixture" },
    "node_modules/own": { version: "1.0.0" },
    "node_modules/recorded": { version: "2.0.0" },
    "node_modules/tool": { version: "3.0.0", dev: true },
    "node_modules/vite": { version: "4.0.0", dev: true },
    ...lock,
  };
  for (const name of Object.keys(packages).filter(Boolean))
    mkdirSync(join(root, name), { recursive: true });
  writeFileSync(join(root, "node_modules/own/LICENSE.md"), TEXT);
  if (vite) writeFileSync(join(root, "node_modules/vite/LICENSE"), TEXT);
  mkdirSync(join(root, "licenses"));
  writeFileSync(join(root, "licenses/recorded.txt"), text);
  writeFileSync(
    join(root, "licenses/index.json"),
    JSON.stringify(
      index ?? {
        "node_modules/recorded": {
          file: "recorded.txt",
          sha256: SHA,
          version: "2.0.0",
        },
      },
    ),
  );
  writeFileSync(join(root, "package-lock.json"), JSON.stringify({ packages }));
  if (absent) rmSync(join(root, absent), { recursive: true });
  return root;
}
function check(name, options, verify) {
  test(name, (t) => {
    const root = repository(options);
    t.after(() => rmSync(root, { recursive: true }));
    verify(checkLicenses(root));
  });
}
const refused = (name, options, expected) =>
  check(name, options, ({ errors }) =>
    assert.ok(
      errors.length === 1 && expected.test(errors[0]),
      `expected one error like ${expected}, got ${JSON.stringify(errors)}`,
    ),
  );

check("own notices and recorded texts pass; development packages are skipped", {}, (result) => {
  assert.deepEqual(result.errors, []);
  assert.equal(result.shipped, 3);
  assert.equal(result.recorded, 1);
});
refused(
  "a shipped package with no notice and no record",
  { index: {} },
  /recorded: no licence file in the package and no entry/,
);
refused(
  "a record for another version",
  { index: { "node_modules/recorded": { file: "recorded.txt", sha256: SHA, version: "1.9.0" } } },
  /recorded: licenses\/index\.json records version 1\.9\.0, the lock has 2\.0\.0/,
);
refused(
  "a recorded text that has changed",
  { text: TEXT + " (edited)" },
  /recorded\.txt does not match its recorded SHA-256/,
);
refused(
  "a record whose file is missing",
  { index: { "node_modules/recorded": { file: "gone.txt", sha256: SHA, version: "2.0.0" } } },
  /licenses\/gone\.txt is missing/,
);
refused(
  "Vite without a notice, although it is a development dependency",
  { vite: false },
  /node_modules\/vite: no licence file/,
);
refused(
  "a shipped package that is not installed",
  {
    lock: { "node_modules/absent": { version: "1.0.0" } },
    absent: "node_modules/absent",
  },
  /absent: not installed/,
);
