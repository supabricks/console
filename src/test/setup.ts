import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { record, storageLeft, takeReported } from "./guards";

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation((...parts) =>
    record("error", parts),
  );
  vi.spyOn(console, "warn").mockImplementation((...parts) =>
    record("warn", parts),
  );
});

afterEach(() => {
  cleanup();
  const left = storageLeft();
  window.localStorage.clear();
  window.sessionStorage.clear();
  for (const cookie of document.cookie.split("; ").filter(Boolean))
    document.cookie = `${cookie.split("=")[0]}=; expires=Thu, 01 Jan 1970 00:00:00 GMT`;
  const reported = takeReported();
  if (left.length)
    throw new Error(`The test left browser storage behind:\n${left.join("\n")}`);
  if (reported.length)
    throw new Error(
      `The test wrote to the browser console:\n${reported.join("\n")}`,
    );
});
