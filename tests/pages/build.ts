import { fileURLToPath } from "node:url";
import { buildVariant } from "../../scripts/build-variant.mjs";

// Where the build under test is. The default build serves the current
// console, so the page tests build the new one for themselves.
export const DIST = fileURLToPath(new URL("../../build/pages", import.meta.url));

export default function globalSetup(): void {
  buildVariant("new", DIST);
}
