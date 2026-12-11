import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { PATCHES, applyPatches } from "./csp-patches.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
// For each patch: the installed module it is for, and what must be gone from
// the module afterwards.
const INSTALLED = {
  "sonner stylesheet insertion": {
    module: "node_modules/sonner/dist/index.mjs",
    gone: /^__insertCSS\(/m,
  },
  "Radix Select viewport style element": {
    module: "node_modules/@radix-ui/react-select/dist/index.mjs",
    gone: /jsx\(\s*"style"/,
  },
  "Radix Scroll Area viewport style element": {
    module: "node_modules/@radix-ui/react-scroll-area/dist/index.mjs",
    gone: /jsx\(\s*"style"/,
  },
  // Here it is a condition that goes: the one that kept a document from
  // getting a constructable stylesheet.
  "CodeMirror style module": {
    module: "node_modules/style-mod/src/style-mod.js",
    gone: /!root\.head && root\.adoptedStyleSheets/,
  },
};

test("every patch has an installed module to check it against", () => {
  assert.deepEqual(PATCHES.map((patch) => patch.what).sort(), Object.keys(INSTALLED).sort());
});

for (const patch of PATCHES)
  test(`${patch.what}: matches the installed module once and removes the element`, () => {
    const { module, gone } = INSTALLED[patch.what];
    const file = root + module;
    assert.ok(existsSync(file), `${module} is not installed`);
    assert.match(file, patch.file);
    const before = readFileSync(file, "utf8");
    const { code, applied } = applyPatches(before, file);
    assert.equal(applied, patch.what);
    assert.notEqual(code, before);
    assert.match(before, gone);
    assert.doesNotMatch(code, gone);
    // Nothing else changes.
    assert.equal(before.replace(patch.find, patch.replace), code);
  });

test("the stylesheet sonner ships has as many rules as the one it would insert", () => {
  // src/ui/index.css imports the file in place of the inserted text. The two
  // are formatted differently, so their blocks and declarations are counted.
  const inserted = JSON.parse(
    readFileSync(root + "node_modules/sonner/dist/index.mjs", "utf8").match(
      /^__insertCSS\((".*")\);$/m,
    )[1],
  );
  const shipped = readFileSync(root + "node_modules/sonner/dist/styles.css", "utf8");
  const blocks = (css) => css.match(/\{/g).length;
  const declarations = (css) =>
    css.replace(/\/\*[\s\S]*?\*\//g, "").match(/[;{]\s*[-a-z]+\s*:/g).length;
  assert.equal(blocks(shipped), blocks(inserted));
  assert.equal(declarations(shipped), declarations(inserted));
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
