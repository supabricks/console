// Tests for check-boundaries.mjs.
//
//   node --test scripts/check-boundaries.test.mjs
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkBoundaries, refusal } from "./check-boundaries.mjs";

// A repository whose src holds the given files.
function repository(files) {
  const root = mkdtempSync(join(tmpdir(), "check-boundaries-"));
  writeFileSync(
    join(root, "tsconfig.app.json"),
    JSON.stringify({
      compilerOptions: {
        moduleResolution: "Bundler",
        module: "ESNext",
        jsx: "react-jsx",
        paths: { "@/*": ["./src/*"] },
      },
      include: ["src"],
    }),
  );
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, "src", path)), { recursive: true });
    writeFileSync(join(root, "src", path), text);
  }
  return root;
}
function errorsOf(files) {
  const root = repository(files);
  try {
    return checkBoundaries(root).errors;
  } finally {
    rmSync(root, { recursive: true });
  }
}

test("every allowed direction passes", () => {
  const errors = errorsOf({
    "boot.ts": 'import("./legacy/main"); import("./app/main");',
    "legacy/main.tsx": 'import "./style.css"; import { a } from "./api";',
    "legacy/api.ts": "export const a = 1;",
    "legacy/style.css": "",
    "app/main.tsx":
      'import "../ui/index.css"; import "@/features/database/page"; import "@/api/client"; import "@/components/section"; import "@/lib/format";',
    "ui/index.css": "",
    "ui/button.tsx": 'import { cn } from "@/lib/format"; export const B = cn;',
    "components/section.tsx": 'export { B } from "../ui/button"; import "@/lib/format";',
    "api/client.ts": 'import "../lib/format"; export const c = 1;',
    "lib/format.ts": "export const cn = 1;",
    "features/database/page.tsx":
      'import "./parts/table"; import "@/features/shared/size"; import "@/components/section"; import "@/ui/button"; import "@/api/client"; import "@/lib/format";',
    "features/database/parts/table.tsx": 'import "../page";',
    "features/shared/size.tsx": 'import "@/api/client"; export const s = 1;',
  });
  assert.deepEqual(errors, []);
});

const crossing = [
  ["ui imports api", "ui/button.tsx", 'import "@/api/client";', /ui may import only ui, lib/],
  ["ui imports a feature", "ui/button.tsx", 'import "../features/database/page";', /ui may import only/],
  ["ui imports components", "ui/button.tsx", 'import "@/components/section";', /ui may import only/],
  ["components imports api", "components/section.tsx", 'import "@/api/client";', /components may import only components, ui, lib/],
  ["components imports a feature", "components/section.tsx", 'import "@/features/database/page";', /components may import only/],
  ["a type-only import counts", "components/section.tsx", 'import type { c } from "@/api/client";', /components may import only/],
  ["a re-export counts", "components/section.tsx", 'export { c } from "../api/client";', /components may import only/],
  ["a dynamic import counts", "components/section.tsx", 'export const load = () => import("@/api/client");', /components may import only/],
  ["api imports ui", "api/client.ts", 'import "@/ui/button";', /api may import only api, lib/],
  ["lib imports api", "lib/format.ts", 'import "@/api/client";', /lib may import only lib/],
  ["a feature imports the app", "features/database/page.tsx", 'import "@/app/main";', /features may import only/],
  ["a feature imports another feature", "features/database/page.tsx", 'import "@/features/sync/page";', /only through features\/shared/],
  ["features/shared imports a feature", "features/shared/size.tsx", 'import "../database/page";', /only through features\/shared/],
  ["the new console imports the current one", "app/main.tsx", 'import "@/legacy/api";', /app may import only/],
  ["the current console imports the new one", "legacy/main.tsx", 'import "../lib/format";', /legacy may import only legacy/],
  ["the start-up script imports a layer directly", "boot.ts", 'import "./api/client";', /boot may import only app, legacy/],
];
const BASE = {
  "boot.ts": "",
  "legacy/main.tsx": "",
  "legacy/api.ts": "",
  "app/main.tsx": "",
  "ui/button.tsx": "",
  "components/section.tsx": "",
  "api/client.ts": "export const c = 1;",
  "lib/format.ts": "",
  "features/database/page.tsx": "",
  "features/sync/page.tsx": "",
  "features/shared/size.tsx": "",
};
for (const [name, file, text, expected] of crossing)
  test(name, () => {
    const errors = errorsOf({ ...BASE, [file]: text });
    assert.equal(errors.length, 1, JSON.stringify(errors));
    assert.match(errors[0], expected);
    assert.ok(errors[0].startsWith(`src/${file} imports`));
  });

test("a test or a story may import the test support; other files may not", () => {
  const files = {
    ...BASE,
    "test/render.tsx": 'import "@/app/main"; import "@/features/database/page";',
    "ui/button.test.tsx": 'import "@/test/render"; import "./button";',
    "ui/button.stories.tsx": 'import "../test/render";',
  };
  assert.deepEqual(errorsOf(files), []);
  const errors = errorsOf({ ...files, "ui/button.tsx": 'import "@/test/render";' });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /src\/ui\/button\.tsx imports .* ui may import only ui, lib/);
});
test("a test follows the layer of its folder", () => {
  const errors = errorsOf({ ...BASE, "ui/button.test.tsx": 'import "@/api/client";' });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /ui may import only ui, lib/);
});
test("the test support may not import the current console", () => {
  const errors = errorsOf({ ...BASE, "test/render.tsx": 'import "@/legacy/api";' });
  assert.match(errors[0], /test may import only/);
});

test("a source file outside the layers is refused", () => {
  const errors = errorsOf({ ...BASE, "helpers/x.ts": "", "stray.ts": "", "types.d.ts": "" });
  assert.deepEqual(errors, [
    "src/helpers/x.ts: is in no layer; see src/README.md",
    "src/stray.ts: is in no layer; see src/README.md",
  ]);
});
test("an import of a file outside the layers is refused", () => {
  const errors = errorsOf({ ...BASE, "helpers/x.ts": "", "ui/button.tsx": 'import "../helpers/x";' });
  assert.ok(errors.some((error) => /src\/ui\/button\.tsx imports .* is in no layer/.test(error)));
});
test("packages are not checked", () => {
  assert.deepEqual(errorsOf({ ...BASE, "ui/button.tsx": 'import "react"; import "@radix-ui/react-slot";' }), []);
});
test("refusal() names the rule", () => {
  assert.equal(refusal("ui/a.tsx", "lib/b.ts"), null);
  assert.equal(refusal("features/a/x.tsx", "features/a/y/z.tsx"), null);
  assert.match(refusal("features/a/x.tsx", "features/b/y.tsx"), /features\/shared/);
});
