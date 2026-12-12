import { test as setup } from "@playwright/test";
import { buildInto } from "../../scripts/build-into.mjs";
import { STORIES } from "../paths.ts";

setup("build the stories page", () => {
  setup.setTimeout(120_000);
  buildInto(STORIES, ".storybook/policy");
});
