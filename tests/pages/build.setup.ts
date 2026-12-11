import { test as setup } from "@playwright/test";
import { buildInto } from "../../scripts/build-into.mjs";
import { DIST } from "../paths.ts";

setup("build the console", () => {
  buildInto(DIST);
});
