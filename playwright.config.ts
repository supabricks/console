import { defineConfig } from "@playwright/test";
import type { Options } from "./tests/pages/fixtures.ts";

// Page tests of the new console. They load a build of it in Chrome from the
// contract server (scripts/contract-server.mjs), once under each profile's
// rules. See tests/README.md.
export default defineConfig<object, Options>({
  testDir: "tests/pages",
  globalSetup: "./tests/pages/build.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { browserName: "chromium", trace: "retain-on-failure" },
  projects: [
    { name: "local", use: { profile: "local" } },
    { name: "governed", use: { profile: "governed" } },
  ],
});
