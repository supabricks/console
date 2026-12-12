import { defineConfig } from "@playwright/test";
import type { Options } from "./tests/pages/fixtures.ts";

// Browser tests of the new console. See tests/README.md.
//
//   local, governed   Page tests: a build of the new console, served by the
//                     contract server under each profile's rules.
//   catalogue         Every story of the component catalogue in both themes:
//                     a screenshot and an accessibility check.
//
// Each builds what it needs first, through the project it depends on.
export default defineConfig<object, Options>({
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { browserName: "chromium", trace: "retain-on-failure" },
  // Screenshots differ between operating systems, so they are kept for Linux
  // only, which is where CI compares them. Elsewhere they are not compared.
  ignoreSnapshots: process.platform !== "linux",
  snapshotPathTemplate: "{testDir}/screenshots/{arg}{ext}",
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.001 } },
  projects: [
    {
      name: "build-pages",
      testDir: "tests/pages",
      testMatch: "build.setup.ts",
    },
    {
      name: "local",
      testDir: "tests/pages",
      dependencies: ["build-pages"],
      use: { profile: "local" },
    },
    {
      name: "governed",
      testDir: "tests/pages",
      dependencies: ["build-pages"],
      use: { profile: "governed" },
    },
    {
      name: "build-catalogue",
      testDir: "tests/catalogue",
      testMatch: "build.setup.ts",
    },
    {
      name: "catalogue",
      testDir: "tests/catalogue",
      dependencies: ["build-catalogue"],
      use: { viewport: { width: 1280, height: 720 } },
    },
  ],
});
