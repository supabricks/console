import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { takeLaunchToken, watchLaunchLinks } from "./launch";

const TOKEN = "0123456789abcdef".repeat(4);

const changed = () => new Promise<void>((done) => window.addEventListener("hashchange", () => done(), { once: true }));

beforeEach(() => window.history.replaceState(null, "", "/"));
afterEach(() => window.history.replaceState(null, "", "/"));

test("the token is taken out of the address, and the entry that held it is replaced", () => {
  window.history.replaceState(null, "", `/#launch=${TOKEN}`);
  const entries = window.history.length;
  expect(takeLaunchToken()).toBe(TOKEN);
  expect(window.location.href).not.toContain("launch");
  expect(window.location.hash).toBe("");
  expect(window.location.pathname).toBe("/");
  // Replaced, not followed by a clean one: going back cannot show it.
  expect(window.history.length).toBe(entries);
  // It is taken once.
  expect(takeLaunchToken()).toBeNull();
});

test("an address without a token is left as it is", () => {
  window.history.replaceState({ kept: true }, "", "/#/databases/app");
  expect(takeLaunchToken()).toBeNull();
  expect(window.location.hash).toBe("#/databases/app");
  expect(window.history.state).toEqual({ kept: true });
});

test.each([
  ["too short", "#launch=abc123"],
  ["not hexadecimal", `#launch=${"g".repeat(64)}`],
  ["upper case", `#launch=${"A".repeat(64)}`],
  ["with more after it", `#launch=${TOKEN}&to=/sync`],
  ["inside a route", `#/sync?launch=${TOKEN}`],
])("a fragment that is not a launch link (%s) is not taken", (_, hash) => {
  window.history.replaceState(null, "", `/${hash}`);
  expect(takeLaunchToken()).toBeNull();
  expect(window.location.hash).toBe(hash);
});

test("a launch link opened in a tab that shows the console gives its token, restores the route, and is never seen by the router", async () => {
  window.history.replaceState(null, "", "/#/sync");
  const tokens: string[] = [];
  const stop = watchLaunchLinks((token) => tokens.push(token));
  // The router's listener, registered after.
  const router = vi.fn();
  window.addEventListener("hashchange", router);
  try {
    // Nothing after the watch hears of this change, so wait for its effect.
    window.location.hash = `#launch=${TOKEN}`;
    await vi.waitFor(() => expect(tokens).toEqual([TOKEN]));
    expect(window.location.hash).toBe("#/sync");
    expect(window.location.href).not.toContain("launch");
    expect(router).not.toHaveBeenCalled();

    // An ordinary change of route goes through, and is the route to restore.
    const second = changed();
    window.location.hash = "#/databases";
    await second;
    expect(router).toHaveBeenCalledTimes(1);
    expect(tokens).toHaveLength(1);
    const other = "f".repeat(64);
    window.location.hash = `#launch=${other}`;
    await vi.waitFor(() => expect(tokens).toEqual([TOKEN, other]));
    expect(window.location.hash).toBe("#/databases");
    expect(router).toHaveBeenCalledTimes(1);
  } finally {
    stop();
    window.removeEventListener("hashchange", router);
  }
});

test("once stopped, it takes nothing", async () => {
  const onToken = vi.fn();
  watchLaunchLinks(onToken)();
  const event = changed();
  window.location.hash = `#launch=${TOKEN}`;
  await event;
  expect(onToken).not.toHaveBeenCalled();
});
