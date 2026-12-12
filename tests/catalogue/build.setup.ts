import { test as setup } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { CATALOGUE, ROOT } from "../paths.ts";

setup("build the catalogue", () => {
  setup.setTimeout(180_000);
  execFileSync(
    process.execPath,
    [
      "node_modules/storybook/dist/bin/dispatcher.js",
      "build",
      "--quiet",
      "--output-dir",
      CATALOGUE,
    ],
    {
      cwd: ROOT,
      env: { ...process.env, STORYBOOK_DISABLE_TELEMETRY: "1" },
      stdio: ["ignore", "ignore", "inherit"],
    },
  );
});
