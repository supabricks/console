import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../", import.meta.url));
// The build of the console that the page tests load, kept apart from dist/.
export const DIST = fileURLToPath(new URL("../build/pages", import.meta.url));
// The built component catalogue.
export const CATALOGUE = fileURLToPath(
  new URL("../build/catalogue", import.meta.url),
);
