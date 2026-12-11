import { fileURLToPath } from "node:url";

export const ROOT = fileURLToPath(new URL("../", import.meta.url));
// The build of the console that the page tests load, kept apart from dist/.
export const DIST = fileURLToPath(new URL("../build/pages", import.meta.url));
// Every story as a plain page, built with the console's configuration.
export const STORIES = fileURLToPath(new URL("../build/stories", import.meta.url));
// The built component catalogue.
export const CATALOGUE = fileURLToPath(
  new URL("../build/catalogue", import.meta.url),
);
