import { test as setup } from "@playwright/test";
import { buildVariant } from "../../scripts/build-variant.mjs";
import { DIST } from "../paths.ts";

setup("build the new console", () => {
  buildVariant("new", DIST);
});
