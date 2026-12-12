import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../", import.meta.url));
// The build of the new console that the page tests load. The default build
// serves the current console, so the tests build the new one for themselves.
export const DIST = fileURLToPath(new URL("../build/pages", import.meta.url));
// The built component catalogue.
export const CATALOGUE = fileURLToPath(
  new URL("../build/catalogue", import.meta.url),
);
