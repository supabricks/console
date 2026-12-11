// Tests for contract-server.mjs. The same requests were compared with the
// platform's two console servers when the script was written; these tests
// keep the answers from drifting.
//
//   node --test scripts/contract-server.test.mjs
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { POLICY, startContractServer } from "./contract-server.mjs";

const FILES = {
  "index.html":
    '<!doctype html><html><head><title>t</title><link rel="stylesheet" href="/assets/a.css"></head>' +
    '<body><script type="module" src="/assets/a.js"></script></body></html>',
  "assets/a.js": "export {}",
  "assets/a.css": "body{}",
  "assets/mark.svg": "<svg xmlns='http://www.w3.org/2000/svg'/>",
  "assets/f.woff2": "font",
};
const dist = mkdtempSync(join(tmpdir(), "contract-server-"));
for (const [path, data] of Object.entries(FILES)) {
  mkdirSync(dirname(join(dist, path)), { recursive: true });
  writeFileSync(join(dist, path), data);
}
writeFileSync(
  join(dist, "console.json"),
  JSON.stringify({
    api_version: 1,
    files: Object.fromEntries(
      Object.entries(FILES).map(([path, data]) => [
        path,
        createHash("sha256").update(data).digest("hex"),
      ]),
    ),
  }),
);
after(() => rmSync(dist, { recursive: true }));

// A request with exactly the given headers; fetch would add its own.
function send(server, method, path, headers = {}) {
  const { hostname, port } = new URL(server.origin);
  return new Promise((resolve, reject) => {
    const request = http.request(
      { host: hostname, port, method, path, headers, agent: false },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            headers: response.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          }),
        );
      },
    );
    request.on("error", reject);
    request.end();
  });
}

describe("local", () => {
  let server;
  before(async () => {
    server = await startContractServer({ profile: "local", dist });
  });
  after(() => server.close());
  const error = (message) =>
    JSON.stringify({ api_version: 1, error: { message } });

  test("index.html carries a style nonce that its policy allows", async () => {
    for (const path of ["/", "/index.html"]) {
      const reply = await send(server, "GET", path);
      assert.equal(reply.status, 200);
      assert.equal(reply.headers["content-type"], "text/html; charset=utf-8");
      const [, nonce] = reply.body.match(
        /<head><meta name="supabricks-style-nonce" content="([0-9a-f]{64})">/,
      );
      assert.equal(
        reply.headers["content-security-policy"],
        POLICY.localIndex(nonce),
      );
    }
  });
  test("the nonce changes with every reply", async () => {
    const [a, b] = await Promise.all([
      send(server, "GET", "/"),
      send(server, "GET", "/"),
    ]);
    assert.notEqual(a.body, b.body);
  });
  test("files are served with their type, the plain policy and the fixed headers", async () => {
    for (const [path, type] of [
      ["/assets/a.js", "text/javascript; charset=utf-8"],
      ["/assets/a.css", "text/css; charset=utf-8"],
      ["/assets/mark.svg", "image/svg+xml"],
      ["/assets/f.woff2", "font/woff2"],
    ]) {
      const reply = await send(server, "GET", path);
      assert.equal(reply.status, 200);
      assert.equal(reply.body, FILES[path.slice(1)]);
      assert.equal(reply.headers["content-type"], type);
      assert.equal(reply.headers["content-security-policy"], POLICY.local);
      assert.equal(reply.headers["cache-control"], "no-store");
      assert.equal(reply.headers["x-content-type-options"], "nosniff");
      assert.equal(reply.headers["referrer-policy"], "no-referrer");
      assert.equal(reply.headers["cross-origin-resource-policy"], "same-origin");
      assert.equal(reply.headers["x-frame-options"], "DENY");
    }
  });
  test("there is no fallback to index.html", async () => {
    for (const path of [
      "/overview",
      "/projects/prj_1/data",
      "/assets/nope.js",
      "/assets/",
      "/favicon.ico",
      "/console.json",
    ]) {
      const reply = await send(server, "GET", path);
      assert.equal(reply.status, 404, path);
      assert.equal(reply.body, error("Console asset not found"));
      assert.equal(reply.headers["content-type"], "application/json");
    }
  });
  test("a query string is refused, even on a file that exists", async () => {
    for (const path of ["/?x=1", "/?", "/assets/a.js?v=1", "/nope?x=1"]) {
      const reply = await send(server, "GET", path);
      assert.equal(reply.status, 403, path);
      assert.equal(reply.body, error("Unexpected console host or URL"));
    }
  });
  test("only GET is allowed", async () => {
    for (const method of ["POST", "PUT", "DELETE", "HEAD"]) {
      const reply = await send(server, method, "/");
      assert.equal(reply.status, 405, method);
      if (method !== "HEAD")
        assert.equal(reply.body, error("Method not allowed"));
    }
  });
  test("another host is refused", async () => {
    const port = new URL(server.origin).port;
    for (const Host of [`localhost:${port}`, "evil.example", "127.0.0.1"]) {
      const reply = await send(server, "GET", "/", { Host });
      assert.equal(reply.status, 403, Host);
      assert.equal(reply.body, error("Unexpected console host or URL"));
    }
  });
  test("another origin or site is refused; the console's own is not", async () => {
    const navigation = {
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Dest": "document",
    };
    const cases = [
      [200, "/", {}],
      [200, "/", { Origin: server.origin }],
      [200, "/", { "Sec-Fetch-Site": "same-origin" }],
      [200, "/", { "Sec-Fetch-Site": "none" }],
      // Reopening a deployment navigates from another loopback port.
      [200, "/", { "Sec-Fetch-Site": "same-site", ...navigation }],
      [403, "/", { "Sec-Fetch-Site": "same-site" }],
      [403, "/assets/a.js", { "Sec-Fetch-Site": "same-site", ...navigation }],
      [403, "/", { "Sec-Fetch-Site": "cross-site" }],
      [403, "/", { Origin: "http://evil.example" }],
      [403, "/assets/a.js", { Origin: "null" }],
    ];
    for (const [status, path, headers] of cases) {
      const reply = await send(server, "GET", path, headers);
      assert.equal(reply.status, status, JSON.stringify([path, headers]));
      if (status === 403)
        assert.equal(
          reply.body,
          error("Cross-origin console requests are refused"),
        );
    }
  });
  test("there is no API", async () => {
    for (const path of ["/api/session", "/api/v1/version", "/api/v1/projects?limit=1"]) {
      const reply = await send(server, "GET", path);
      assert.equal(reply.status, 501, path);
      assert.equal(reply.body, error("The contract server has no API"));
    }
  });
});

describe("governed", () => {
  let server;
  before(async () => {
    server = await startContractServer({ profile: "governed", dist });
  });
  after(() => server.close());

  test("index.html is served at the console's addresses, without a nonce", async () => {
    assert.equal(server.url, server.origin + "/auth/v1/console");
    for (const path of ["/auth/v1/console", "/auth/v1/", "/index.html"]) {
      const reply = await send(server, "GET", path);
      assert.equal(reply.status, 200, path);
      assert.equal(reply.body, FILES["index.html"]);
      assert.equal(reply.headers["content-security-policy"], POLICY.governed);
    }
  });
  test("files are served with their type, the governed policy and the fixed headers", async () => {
    for (const [path, type] of [
      ["/assets/a.js", "text/javascript; charset=utf-8"],
      ["/assets/a.css", "text/css; charset=utf-8"],
      ["/assets/mark.svg", "image/svg+xml"],
      ["/assets/f.woff2", "font/woff2"],
    ]) {
      const reply = await send(server, "GET", path);
      assert.equal(reply.status, 200);
      assert.equal(reply.body, FILES[path.slice(1)]);
      assert.equal(reply.headers["content-type"], type);
      assert.equal(reply.headers["content-security-policy"], POLICY.governed);
      assert.equal(reply.headers["cache-control"], "no-store");
      assert.equal(reply.headers["x-content-type-options"], "nosniff");
      assert.equal(reply.headers["referrer-policy"], "same-origin");
    }
  });
  test("anything else is refused: no fallback, no query string, only GET", async () => {
    const cases = [
      ["GET", "/"],
      ["GET", "/auth/v1"],
      ["GET", "/auth/v1/console/"],
      ["GET", "/auth/v1/console/overview"],
      ["GET", "/assets/nope.js"],
      ["GET", "/favicon.ico"],
      ["GET", "/console.json"],
      ["GET", "/auth/v1/console?x=1"],
      ["GET", "/auth/v1/console?"],
      ["GET", "/assets/a.js?v=1"],
      ["POST", "/auth/v1/console"],
      ["PUT", "/assets/a.js"],
      // No sign-in and no API either.
      ["GET", "/auth/v1/context"],
      ["POST", "/auth/v1/control"],
      ["GET", "/api/v1/version"],
    ];
    for (const [method, path] of cases) {
      const reply = await send(server, method, path);
      assert.equal(reply.status, 403, `${method} ${path}`);
      assert.equal(reply.body, "Request refused.");
      assert.equal(reply.headers["content-type"], "text/html; charset=utf-8");
      assert.equal(
        reply.headers["content-security-policy"],
        POLICY.governedRefusal,
      );
      assert.equal(reply.headers["referrer-policy"], "no-referrer");
    }
  });
  test("another host is refused; another origin is not, for a file", async () => {
    const refused = await send(server, "GET", "/auth/v1/console", {
      Host: "evil.example",
    });
    assert.equal(refused.status, 403);
    assert.equal(refused.body, "Unexpected host.");
    const served = await send(server, "GET", "/auth/v1/console", {
      Origin: "http://evil.example",
    });
    assert.equal(served.status, 200);
  });
});

test("a build the console server would refuse is refused at start", async () => {
  const bad = mkdtempSync(join(tmpdir(), "contract-server-bad-"));
  writeFileSync(join(bad, "index.html"), FILES["index.html"]);
  await assert.rejects(
    startContractServer({ profile: "local", dist: bad }),
    /would refuse this build/,
  );
  rmSync(bad, { recursive: true });
});
test("an unknown profile is refused", async () => {
  await assert.rejects(
    startContractServer({ profile: "cloud", dist }),
    /profile must be local or governed/,
  );
});
