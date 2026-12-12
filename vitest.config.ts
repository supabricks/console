import { defineConfig, mergeConfig } from "vitest/config";
import base from "./vite.config.ts";

// Unit and component tests. They sit beside the code they test as *.test.ts
// or *.test.tsx.
export default mergeConfig(
  base,
  defineConfig({
    test: {
      environment: "jsdom",
      include: ["src/**/*.test.{ts,tsx}"],
      setupFiles: ["src/test/setup.ts"],
      restoreMocks: true,
    },
  }),
);
