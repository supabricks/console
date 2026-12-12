// A static server that serves a built console under the same rules as the
// platform, so that a page that breaks one fails here and not in the
// platform's release run. It reproduces what the two console servers in
// supabricks/platform do with a request for a file:
//
//   local     crates/local/src/console/server.rs
//   governed  crates/local/src/identity/transport.rs
//
// That is: the content security policy of each profile, the style nonce in
// index.html (local only), the response headers, no query strings, no
// fallback to index.html, and a refusal of any other host or origin. It has
// no API: a request the real server would pass to the API is answered with an
// error, so pages under test bring their own data.
//
//   node scripts/contract-server.mjs local|governed [dist] [port]
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checkBuild } from "./check-build.mjs";

const TYPES = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  svg: "image/svg+xml",
  woff2: "font/woff2",
};

// The policies, as the platform sends them.
export const POLICY = {
  // Every reply of the local server that is not index.html.
  local:
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  // index.html of the local server.
  localIndex: (nonce) =>
    `default-src 'none'; script-src 'self'; style-src 'self' 'nonce-${nonce}'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
  // Every file of the governed server.
  governed:
    "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self' https:; frame-ancestors 'none'; base-uri 'none'",
  // The governed server's refusal page.
  governedRefusal:
    "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
};

// Read the build the way the platform does at start, and refuse the same
// builds.
function load(dist) {
  const { errors } = checkBuild(dist);
  if (errors.length)
    throw new Error(
      `The console server would refuse this build: ${errors.join("; ")}`,
    );
  const manifest = JSON.parse(readFileSync(join(dist, "console.json"), "utf8"));
  const files = new Map();
  for (const name of Object.keys(manifest.files))
    files.set("/" + name, {
      type: TYPES[name.split(".").pop()],
      data: readFileSync(join(dist, name)),
    });
  return files;
}

const one = (value) => (Array.isArray(value) ? undefined : value);

function local(files, host, request) {
  const origin = `http://${host}`;
  const headers = (type, policy = POLICY.local) => ({
    "Content-Type": type,
    Connection: "close",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "Cross-Origin-Resource-Policy": "same-origin",
    "X-Frame-Options": "DENY",
    "Content-Security-Policy": policy,
  });
  const fail = (status, message) => ({
    status,
    headers: headers("application/json"),
    body: JSON.stringify({ api_version: 1, error: { message } }),
  });
  const [path, query] = request.url.split(/\?(.*)/s);
  const v1 = path.startsWith("/api/v1/");
  if (request.headers.host !== host || (query !== undefined && !v1))
    return fail(403, "Unexpected console host or URL");
  const from = one(request.headers.origin);
  const site = one(request.headers["sec-fetch-site"]);
  // Reopening a deployment navigates between loopback ports, so a top-level
  // navigation to / may come from the same site.
  const launch =
    request.method === "GET" &&
    path === "/" &&
    from === undefined &&
    request.headers["sec-fetch-mode"] === "navigate" &&
    request.headers["sec-fetch-dest"] === "document";
  if (
    ("origin" in request.headers && from !== origin) ||
    (site !== undefined &&
      site !== "same-origin" &&
      site !== "none" &&
      !(site === "same-site" && launch))
  )
    return fail(403, "Cross-origin console requests are refused");
  if (v1 || path.startsWith("/api/"))
    return fail(501, "The contract server has no API");
  if (request.method !== "GET") return fail(405, "Method not allowed");
  const name = path === "/" ? "/index.html" : path;
  const file = files.get(name);
  if (!file) return fail(404, "Console asset not found");
  if (name !== "/index.html")
    return { status: 200, headers: headers(file.type), body: file.data };
  const nonce = randomBytes(32).toString("hex");
  return {
    status: 200,
    headers: headers(file.type, POLICY.localIndex(nonce)),
    body: file.data
      .toString("utf8")
      .replace(
        "<head>",
        `<head><meta name="supabricks-style-nonce" content="${nonce}">`,
      ),
  };
}

function governed(files, host, request) {
  const refuse = (message) => ({
    status: 403,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": POLICY.governedRefusal,
    },
    body: message,
  });
  if (request.headers.host !== host) return refuse("Unexpected host.");
  // A file is served only for a GET of its exact address, so a query string
  // falls through to the refusal.
  const name =
    request.url === "/auth/v1/" || request.url === "/auth/v1/console"
      ? "/index.html"
      : request.url;
  const file = request.method === "GET" ? files.get(name) : undefined;
  if (!file) return refuse("Request refused.");
  return {
    status: 200,
    headers: {
      "Content-Type": file.type,
      "Cache-Control": "no-store",
      "Referrer-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": POLICY.governed,
    },
    body: file.data,
  };
}

// Start a server for one profile. Resolves to the address of the console and
// a function that stops the server.
export async function startContractServer({ profile, dist, port = 0 }) {
  if (profile !== "local" && profile !== "governed")
    throw new Error(`profile must be local or governed, not "${profile}"`);
  const files = load(dist);
  const answer = profile === "local" ? local : governed;
  let host;
  const server = createServer((request, response) => {
    const reply = answer(files, host, request);
    request.resume();
    response.writeHead(reply.status, reply.headers);
    response.end(request.method === "HEAD" ? undefined : reply.body);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  host = `127.0.0.1:${server.address().port}`;
  const origin = `http://${host}`;
  return {
    profile,
    origin,
    url: origin + (profile === "local" ? "/" : "/auth/v1/console"),
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const [profile, dist, port] = process.argv.slice(2);
  try {
    const server = await startContractServer({
      profile,
      dist: dist ?? fileURLToPath(new URL("../dist/", import.meta.url)),
      port: Number(port ?? 0),
    });
    console.log(`${server.profile} console: ${server.url}`);
  } catch (error) {
    console.error(error.message);
    console.error(
      "usage: node scripts/contract-server.mjs local|governed [dist] [port]",
    );
    process.exit(1);
  }
}
