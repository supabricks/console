import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PATCHES, applyPatches } from "./csp-patches.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const INSTALLED = {
  "Radix Select viewport style element": "node_modules/@radix-ui/react-select/dist/index.mjs",
  "Radix Scroll Area viewport style element": "node_modules/@radix-ui/react-scroll-area/dist/index.mjs",
};

test("every patch has an installed module to check it against", () => {
  assert.deepEqual(PATCHES.map((patch) => patch.what).sort(), Object.keys(INSTALLED).sort());
});

for (const patch of PATCHES)
  test(`${patch.what}: matches the installed module once and removes the element`, () => {
    const file = root + INSTALLED[patch.what];
    assert.ok(existsSync(file), `${INSTALLED[patch.what]} is not installed`);
    assert.match(file, patch.file);
    const before = readFileSync(file, "utf8");
    const { code, applied } = applyPatches(before, file);
    assert.equal(applied, patch.what);
    assert.notEqual(code, before);
    assert.doesNotMatch(code, /jsx\(\s*"style"/);
    // Nothing else changes.
    assert.equal(before.replace(patch.find, patch.replace), code);
  });

const SAMPLE = [
  { what: "sample", file: /[\\/]sample\.mjs$/, find: /insert\(\)/, replace: "null" },
];
test("a module without a patch is left alone", () => {
  assert.deepEqual(applyPatches("insert()", "/x/other.mjs", SAMPLE), { code: "insert()", applied: null });
});
test("a patch that no longer matches fails the build with its name", () => {
  assert.throws(() => applyPatches("changed()", "/x/sample.mjs", SAMPLE), /CSP patch "sample" matched 0 times/);
});
test("a patch that matches twice fails the build", () => {
  assert.throws(() => applyPatches("insert(); insert()", "/x/sample.mjs", SAMPLE), /matched 2 times/);
});
test("a query on the module id is ignored by the plugin", async () => {
  const { cspPatches } = await import("./csp-patches.mjs");
  const plugin = cspPatches(SAMPLE);
  assert.deepEqual(plugin.transform.call({ error() {} }, "a = insert()", "/x/sample.mjs?v=1"), { code: "a = null", map: null });
  assert.equal(plugin.transform.call({ error() {} }, "a = insert()", "/x/other.mjs"), null);
});
