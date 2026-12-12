// Checks a built console against the rules of the platform's console server,
// so that a build the server would refuse fails here first. The rules are
// those of crates/local/src/console/assets.rs and server.rs in
// supabricks/platform, plus what the two content security policies imply for
// index.html and the stylesheets.
//
//   node scripts/check-build.mjs [dist]
//
// Exits with status 1 when a rule is broken. Warns when more than 80% of a
// limit is used.
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const LIMITS = {
  files: 256,
  fileBytes: 5 * 1024 * 1024,
  totalBytes: 20 * 1024 * 1024,
  depth: 4,
};
export const TYPES = [".html", ".js", ".css", ".svg", ".woff2"];
const MiB = (bytes) => (bytes / 1048576).toFixed(2) + " MiB";

export function checkBuild(dist) {
  const errors = [];
  const warnings = [];
  const rule = (ok, message) => {
    if (!ok) errors.push(message);
  };
  const room = (used, limit, what) => {
    if (used > limit * 0.8)
      warnings.push(
        `${what}: ${Math.round((used / limit) * 100)}% of the limit is used`,
      );
  };

  // Every file below dist, the manifest included, as the server reads them.
  const files = [];
  const visit = (dir, parts) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      const relative = [...parts, name];
      const stat = lstatSync(path);
      rule(
        relative.length <= LIMITS.depth,
        `${relative.join("/")}: deeper than ${LIMITS.depth} path components`,
      );
      if (stat.isDirectory()) visit(path, relative);
      else if (stat.isFile())
        files.push({ path: relative.join("/"), data: readFileSync(path) });
      else rule(false, `${relative.join("/")}: not a regular file`);
    }
  };
  try {
    visit(dist, []);
  } catch {
    return { errors: [`${dist}: not a readable directory`], warnings };
  }

  const total = files.reduce((sum, file) => sum + file.data.length, 0);
  rule(
    files.length <= LIMITS.files,
    `${files.length} files with the manifest; the server takes at most ${LIMITS.files}`,
  );
  rule(
    total <= LIMITS.totalBytes,
    `${MiB(total)} in total; the server takes at most ${MiB(LIMITS.totalBytes)}`,
  );
  room(files.length, LIMITS.files, "file count");
  room(total, LIMITS.totalBytes, "total size");
  for (const file of files) {
    rule(
      file.data.length <= LIMITS.fileBytes,
      `${file.path}: ${MiB(file.data.length)}; one file may be at most ${MiB(LIMITS.fileBytes)}`,
    );
    room(file.data.length, LIMITS.fileBytes, `size of ${file.path}`);
  }

  const assets = files.filter((file) => file.path !== "console.json");
  for (const file of assets)
    rule(
      TYPES.includes(extname(file.path)),
      `${file.path}: the server serves only ${TYPES.join(" ")}`,
    );

  // The manifest lists every other file with its SHA-256, and nothing else.
  const manifest = files.find((file) => file.path === "console.json");
  rule(manifest, "console.json is missing");
  if (manifest) {
    let listed;
    try {
      listed = JSON.parse(manifest.data.toString("utf8"));
    } catch {
      rule(false, "console.json is not JSON");
    }
    if (listed) {
      rule(
        Object.keys(listed).sort().join() === "api_version,files",
        "console.json must have api_version and files, and nothing else",
      );
      rule(listed.api_version === 1, "console.json: api_version must be 1");
      const names = Object.keys(listed.files ?? {}).sort();
      rule(
        names.join("\n") ===
          assets
            .map((file) => file.path)
            .sort()
            .join("\n"),
        "console.json does not list exactly the files in the build",
      );
      for (const file of assets) {
        const sha = createHash("sha256").update(file.data).digest("hex");
        if (listed.files?.[file.path] !== undefined)
          rule(
            listed.files[file.path] === sha,
            `${file.path}: SHA-256 differs from console.json`,
          );
      }
    }
  }

  // index.html. The local server puts the style nonce after a bare <head>.
  // Neither policy allows an inline script or style, another origin, or a
  // query string outside /api/v1.
  const index = assets.find((file) => file.path === "index.html");
  rule(index, "index.html is missing");
  if (index) {
    const html = index.data.toString("utf8");
    rule(
      html.split("<head>").length === 2,
      "index.html must contain a bare <head> exactly once",
    );
    rule(
      !/<script(?![^>]*\ssrc=)[^>]*>/i.test(html),
      "index.html has an inline <script>; script-src is 'self'",
    );
    rule(
      !/<style[\s>]/i.test(html) && !/\sstyle=/i.test(html),
      "index.html has inline styles; both policies block them",
    );
    for (const [, url] of html.matchAll(/\s(?:src|href)="([^"]*)"/g)) {
      rule(
        !/^([a-z][a-z0-9+.-]*:)?\/\//i.test(url),
        `index.html refers to another origin: ${url}`,
      );
      rule(
        !url.includes("?"),
        `index.html refers to a URL with a query string, which the server refuses: ${url}`,
      );
      if (url.startsWith("/") && !url.startsWith("//"))
        rule(
          assets.some((file) => "/" + file.path === url.split("#")[0]),
          `index.html refers to a file that is not in the build: ${url}`,
        );
    }
  }

  // Stylesheets: fonts must be files (font-src 'self'), and nothing may come
  // from another origin.
  for (const file of assets.filter((file) => file.path.endsWith(".css"))) {
    const css = file.data.toString("utf8");
    rule(
      !/url\(\s*["']?data:(font|application\/(x-)?font)/i.test(css),
      `${file.path}: a font is inlined as data:, which font-src 'self' refuses`,
    );
    rule(
      !/url\(\s*["']?(https?:)?\/\//i.test(css) &&
        !/@import\s+["'](https?:)?\/\//i.test(css),
      `${file.path}: refers to another origin`,
    );
    rule(
      !/url\(\s*["']?[^)"']*\.(woff2|svg|css|js)\?/i.test(css),
      `${file.path}: refers to a file with a query string`,
    );
  }

  // Scripts: a chunk address with a query string would be refused.
  for (const file of assets.filter((file) => file.path.endsWith(".js"))) {
    const hit = /["'`]\.{0,2}\/[\w./-]+\.(js|css)\?[\w=&.-]+["'`]/.exec(
      file.data.toString("utf8"),
    );
    rule(
      !hit,
      `${file.path}: refers to a chunk with a query string: ${hit?.[0]}`,
    );
  }

  const largest = files.reduce(
    (a, b) => (b.data.length > a.data.length ? b : a),
    { path: "", data: Buffer.alloc(0) },
  );
  const byType = Object.fromEntries(
    TYPES.map((type) => [
      type,
      assets.filter((file) => file.path.endsWith(type)).length,
    ]),
  );
  return {
    errors,
    warnings,
    files: files.length,
    totalBytes: total,
    largest: { path: largest.path, bytes: largest.data.length },
    byType,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dist =
    process.argv[2] ?? fileURLToPath(new URL("../dist/", import.meta.url));
  const result = checkBuild(dist);
  if (result.files !== undefined) {
    console.log(
      `${result.files} of ${LIMITS.files} files (${Object.entries(result.byType)
        .map(([type, count]) => `${count} ${type}`)
        .join(", ")}, and the manifest)`,
    );
    console.log(
      `${MiB(result.totalBytes)} of ${MiB(LIMITS.totalBytes)}; largest ${result.largest.path}, ${MiB(result.largest.bytes)} of ${MiB(LIMITS.fileBytes)}`,
    );
  }
  for (const warning of result.warnings) console.log(`warning: ${warning}`);
  for (const error of result.errors) console.log(`error: ${error}`);
  console.log(
    result.errors.length
      ? `The console server would refuse this build: ${result.errors.length} rule(s) broken`
      : "The build meets the console server's rules",
  );
  process.exit(result.errors.length ? 1 : 0);
}
