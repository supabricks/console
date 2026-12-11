// Tests for check-build.mjs: a build that meets the rules passes, and each
// rule refuses a build that breaks it.
//
//   node --test scripts/check-build.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkBuild, LIMITS } from "./check-build.mjs";

const HTML =
  '<!doctype html><html><head><title>t</title><link rel="stylesheet" href="/assets/a.css"></head>' +
  '<body><script type="module" src="/assets/a.js"></script></body></html>';
const GOOD = {
  "index.html": HTML,
  "assets/a.js": "export {}",
  "assets/a.css": "body{font-family:x}",
  "assets/f.woff2": "font",
};

// Write files and, unless told otherwise, a manifest that matches them.
function build(files, { manifest = true, change } = {}) {
  const dist = mkdtempSync(join(tmpdir(), "check-build-"));
  for (const [path, data] of Object.entries(files)) {
    mkdirSync(dirname(join(dist, path)), { recursive: true });
    writeFileSync(join(dist, path), data);
  }
  if (manifest) {
    const listed = {
      api_version: 1,
      files: Object.fromEntries(
        Object.entries(files).map(([path, data]) => [
          path,
          createHash("sha256").update(data).digest("hex"),
        ]),
      ),
    };
    change?.(listed);
    writeFileSync(join(dist, "console.json"), JSON.stringify(listed));
  }
  return dist;
}
function refused(name, files, expected, options) {
  test(name, (t) => {
    const dist = build(files, options);
    t.after(() => rmSync(dist, { recursive: true }));
    options?.after?.(dist);
    const { errors } = checkBuild(dist);
    assert.ok(
      errors.some((error) => expected.test(error)),
      `expected an error like ${expected}, got ${JSON.stringify(errors)}`,
    );
  });
}

test("a build that meets the rules passes", (t) => {
  const dist = build(GOOD);
  t.after(() => rmSync(dist, { recursive: true }));
  const result = checkBuild(dist);
  assert.deepEqual(result.errors, []);
  assert.equal(result.files, 5);
});

test("a directory that does not exist is refused", () => {
  assert.equal(checkBuild("/nonexistent/dist").errors.length, 1);
});

refused(
  "a file type the server does not serve",
  { ...GOOD, "assets/logo.png": "png" },
  /logo\.png: the server serves only/,
);
refused(
  "a source map",
  { ...GOOD, "assets/a.js.map": "{}" },
  /a\.js\.map: the server serves only/,
);
refused(
  "more files than the limit, counting the manifest",
  {
    ...GOOD,
    ...Object.fromEntries(
      Array.from({ length: LIMITS.files - 4 }, (_, i) => [
        `assets/c${i}.js`,
        "",
      ]),
    ),
  },
  /257 files with the manifest/,
);
test("exactly the limit of files passes", (t) => {
  const dist = build({
    ...GOOD,
    ...Object.fromEntries(
      Array.from({ length: LIMITS.files - 5 }, (_, i) => [
        `assets/c${i}.js`,
        "",
      ]),
    ),
  });
  t.after(() => rmSync(dist, { recursive: true }));
  const result = checkBuild(dist);
  assert.deepEqual(result.errors, []);
  assert.equal(result.files, LIMITS.files);
  assert.ok(result.warnings.some((warning) => /file count: 100%/.test(warning)));
});
refused(
  "a path deeper than four components",
  { ...GOOD, "assets/a/b/c/d.js": "" },
  /assets\/a\/b\/c\/d\.js: deeper than 4/,
);
refused(
  "a file over 5 MiB",
  { ...GOOD, "assets/big.js": Buffer.alloc(LIMITS.fileBytes + 1) },
  /big\.js: 5\.00 MiB; one file may be at most/,
);
refused(
  "more than 20 MiB in total",
  {
    ...GOOD,
    ...Object.fromEntries(
      Array.from({ length: 5 }, (_, i) => [
        `assets/part${i}.js`,
        Buffer.alloc(LIMITS.fileBytes - 1),
      ]),
    ),
  },
  /in total; the server takes at most 20\.00 MiB/,
);
refused("a symbolic link", GOOD, /link\.js: not a regular file/, {
  after: (dist) => symlinkSync(join(dist, "assets/a.js"), join(dist, "assets/link.js")),
});

refused("no manifest", GOOD, /console\.json is missing/, { manifest: false });
refused("a manifest that omits a file", GOOD, /does not list exactly/, {
  change: (listed) => delete listed.files["assets/a.css"],
});
refused("a manifest that lists a missing file", GOOD, /does not list exactly/, {
  change: (listed) => (listed.files["assets/gone.js"] = "0".repeat(64)),
});
refused("a manifest with a wrong checksum", GOOD, /a\.js: SHA-256 differs/, {
  change: (listed) => (listed.files["assets/a.js"] = "0".repeat(64)),
});
refused("a manifest with another version", GOOD, /api_version must be 1/, {
  change: (listed) => (listed.api_version = 2),
});
refused("a manifest with an extra field", GOOD, /and nothing else/, {
  change: (listed) => (listed.built = "today"),
});

const { "index.html": _, ...WITHOUT_INDEX } = GOOD;
refused("no index.html", WITHOUT_INDEX, /index\.html is missing/);
refused(
  "a <head> with attributes",
  { ...GOOD, "index.html": HTML.replace("<head>", '<head lang="en">') },
  /bare <head> exactly once/,
);
refused(
  "an inline script",
  { ...GOOD, "index.html": HTML.replace("</body>", "<script>1</script></body>") },
  /inline <script>/,
);
refused(
  "an inline style element",
  { ...GOOD, "index.html": HTML.replace("</head>", "<style>a{}</style></head>") },
  /inline styles/,
);
refused(
  "a style attribute",
  { ...GOOD, "index.html": HTML.replace("<body>", '<body style="margin:0">') },
  /inline styles/,
);
refused(
  "a script from another origin",
  { ...GOOD, "index.html": HTML.replace("/assets/a.js", "https://cdn.example/a.js") },
  /refers to another origin/,
);
refused(
  "an asset address with a query string",
  { ...GOOD, "index.html": HTML.replace("/assets/a.css", "/assets/a.css?v=1") },
  /query string, which the server refuses/,
);
refused(
  "a reference to a file that is not in the build",
  { ...GOOD, "index.html": HTML.replace("/assets/a.js", "/assets/b.js") },
  /not in the build: \/assets\/b\.js/,
);

refused(
  "a font inlined in a stylesheet",
  { ...GOOD, "assets/a.css": "@font-face{src:url(data:font/woff2;base64,AA)}" },
  /a font is inlined as data:/,
);
refused(
  "a stylesheet that loads from another origin",
  { ...GOOD, "assets/a.css": "@font-face{src:url(https://fonts.example/f.woff2)}" },
  /a\.css: refers to another origin/,
);
refused(
  "a stylesheet that refers to a file with a query string",
  { ...GOOD, "assets/a.css": "@font-face{src:url(/assets/f.woff2?v=2)}" },
  /a\.css: refers to a file with a query string/,
);
refused(
  "a script that loads a chunk with a query string",
  { ...GOOD, "assets/a.js": 'import("./b.js?v=1")' },
  /a\.js: refers to a chunk with a query string/,
);
