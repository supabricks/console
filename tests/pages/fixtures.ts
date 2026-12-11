import { test as base, expect } from "@playwright/test";
import {
  startContractServer,
  type ContractServer,
} from "../../scripts/contract-server.mjs";
import { DIST } from "../paths.ts";

export interface Options {
  // Whose rules the contract server applies. Set per project.
  profile: "local" | "governed";
  // The build it serves. The console's, unless the project says otherwise.
  dist: string;
}

// What a page did that the qualification suite would fail it for.
export interface Report {
  // Refused by the content security policy.
  violations: string[];
  // Errors and warnings on the browser console, and uncaught exceptions.
  messages: string[];
  // Requests that failed or were answered with an error.
  failed: string[];
  // Requests to another origin.
  external: string[];
  // What was left in localStorage, sessionStorage or cookies.
  stored: string[];
  // A test that expects one of the above removes it by pattern.
  expect(pattern: RegExp): void;
}

interface Fixtures {
  // The address to open: / locally, /auth/v1/console when governed.
  consoleUrl: string;
  report: Report;
}
interface WorkerFixtures {
  server: ContractServer;
}

// The browser asks for /favicon.ico by itself and the console has none yet.
// Nothing else is excused.
const FAVICON = /\/favicon\.ico$/;

export const test = base.extend<Fixtures, WorkerFixtures & Options>({
  profile: ["local", { option: true, scope: "worker" }],
  dist: [DIST, { option: true, scope: "worker" }],

  server: [
    async ({ profile, dist }, use) => {
      const server = await startContractServer({ profile, dist });
      await use(server);
      await server.close();
    },
    { scope: "worker" },
  ],

  consoleUrl: async ({ server }, use) => {
    await use(server.url);
  },

  report: async ({}, use) => {
    const expected: RegExp[] = [];
    const report: Report = {
      violations: [],
      messages: [],
      failed: [],
      external: [],
      stored: [],
      expect: (pattern) => void expected.push(pattern),
    };
    await use(report);
    const lists = ["violations", "messages", "failed", "external", "stored"] as const;
    for (const list of lists)
      report[list] = report[list].filter(
        (entry) => !expected.some((pattern) => pattern.test(entry)),
      );
    const found = Object.fromEntries(lists.map((list) => [list, report[list]]));
    expect(found, "the page broke a rule of the console").toEqual(
      Object.fromEntries(lists.map((list) => [list, []])),
    );
  },

  // Every test's page is watched, and checked when the test ends.
  page: async ({ page, context, server, report }, use) => {
    await page.exposeFunction("__reportViolation", (text: string) => {
      report.violations.push(text);
    });
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        void (window as unknown as { __reportViolation(text: string): void }).__reportViolation(
          `${event.violatedDirective}: ${event.blockedURI || "inline"}`,
        );
      });
    });
    page.on("pageerror", (error) => report.messages.push(`uncaught: ${error.message}`));
    page.on("console", (message) => {
      const type = message.type();
      if (type !== "error" && type !== "warning") return;
      if (FAVICON.test(message.location().url)) return;
      report.messages.push(`${type}: ${message.text()}`);
    });
    page.on("request", (request) => {
      const url = request.url();
      if (!url.startsWith(server.origin + "/") && !/^(data|blob|about):/.test(url))
        report.external.push(url);
    });
    page.on("requestfailed", (request) => {
      if (!FAVICON.test(request.url()))
        report.failed.push(`${request.method()} ${request.url()}: ${request.failure()?.errorText}`);
    });
    page.on("response", (response) => {
      if (response.status() >= 400 && !FAVICON.test(response.url()))
        report.failed.push(
          `${response.status()} ${response.request().method()} ${new URL(response.url()).pathname}`,
        );
    });

    await use(page);

    if (!page.isClosed() && page.url().startsWith(server.origin + "/"))
      report.stored.push(
        ...(await page.evaluate(() => [
          ...Object.keys(localStorage).map((key) => `localStorage: ${key}`),
          ...Object.keys(sessionStorage).map((key) => `sessionStorage: ${key}`),
        ])),
      );
    for (const cookie of await context.cookies())
      report.stored.push(`cookie: ${cookie.name}`);
  },
});

export { expect };
