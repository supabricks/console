import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vite.config.ts";

// Unit and component tests of the new console. They sit beside the code they
// test as *.test.ts or *.test.tsx. The current console in src/legacy is tested
// by the scripts in scripts/, not here.
export default mergeConfig(
  base,
  defineConfig({
    test: {
      environment: "jsdom",
      include: ["src/**/*.test.{ts,tsx}"],
      exclude: ["src/legacy/**"],
      setupFiles: ["src/test/setup.ts"],
      restoreMocks: true,
    },
  }),
);
