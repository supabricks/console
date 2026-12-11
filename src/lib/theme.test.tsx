import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test } from "vitest";
import { createThemeStore, useTheme, type ThemeStore } from "./theme";

// A window whose system setting the test controls.
function fakeWindow(systemDark: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    matches: systemDark,
    addEventListener: (_: "change", listener: () => void) =>
      listeners.add(listener),
    removeEventListener: (_: "change", listener: () => void) =>
      listeners.delete(listener),
  };
  const target = {
    document,
    matchMedia: (text: string) => {
      expect(text).toBe("(prefers-color-scheme: dark)");
      return query;
    },
  } as unknown as Window;
  return {
    target,
    listening: () => listeners.size,
    setSystem(dark: boolean) {
      query.matches = dark;
      for (const listener of listeners) listener();
    },
  };
}
const isDark = () => document.documentElement.classList.contains("dark");

afterEach(() => document.documentElement.classList.remove("dark"));

test("follows a light system", () => {
  const store = createThemeStore(fakeWindow(false).target);
  store.start();
  expect(store.getState()).toEqual({ theme: "light", choice: "system" });
  expect(isDark()).toBe(false);
});

test("follows a dark system, and applies it when started", () => {
  const store = createThemeStore(fakeWindow(true).target);
  expect(isDark()).toBe(false);
  store.start();
  expect(store.getState()).toEqual({ theme: "dark", choice: "system" });
  expect(isDark()).toBe(true);
});

test("follows the system when it changes", () => {
  const system = fakeWindow(false);
  const store = createThemeStore(system.target);
  store.start();
  system.setSystem(true);
  expect(store.getState().theme).toBe("dark");
  expect(isDark()).toBe(true);
  system.setSystem(false);
  expect(isDark()).toBe(false);
});

test("a choice wins over the system, and survives a system change", () => {
  const system = fakeWindow(false);
  const store = createThemeStore(system.target);
  store.start();
  store.setChoice("dark");
  expect(store.getState()).toEqual({ theme: "dark", choice: "dark" });
  expect(isDark()).toBe(true);
  system.setSystem(true);
  system.setSystem(false);
  expect(store.getState()).toEqual({ theme: "dark", choice: "dark" });
  expect(isDark()).toBe(true);
});

test("choosing system follows the system again", () => {
  const system = fakeWindow(true);
  const store = createThemeStore(system.target);
  store.start();
  store.setChoice("light");
  expect(isDark()).toBe(false);
  store.setChoice("system");
  expect(store.getState()).toEqual({ theme: "dark", choice: "system" });
  expect(isDark()).toBe(true);
});

test("listeners hear a change, once, and not a repeat of the same choice", () => {
  const store = createThemeStore(fakeWindow(false).target);
  store.start();
  let heard = 0;
  const stop = store.subscribe(() => heard++);
  store.setChoice("dark");
  store.setChoice("dark");
  expect(heard).toBe(1);
  // The same theme by another choice is still a change of choice.
  store.setChoice("light");
  store.setChoice("system");
  expect(heard).toBe(3);
  stop();
  store.setChoice("dark");
  expect(heard).toBe(3);
});

test("the state object changes only when the theme or choice does", () => {
  const store = createThemeStore(fakeWindow(false).target);
  const before = store.getState();
  store.setChoice("system");
  expect(store.getState()).toBe(before);
  store.setChoice("dark");
  expect(store.getState()).not.toBe(before);
});

test("stopping stops following the system", () => {
  const system = fakeWindow(false);
  const store = createThemeStore(system.target);
  const stop = store.start();
  expect(system.listening()).toBe(1);
  stop();
  expect(system.listening()).toBe(0);
  system.setSystem(true);
  expect(isDark()).toBe(false);
});

test("a browser without matchMedia is light, and a choice still works", () => {
  const store = createThemeStore({ document } as unknown as Window);
  store.start();
  expect(store.getState()).toEqual({ theme: "light", choice: "system" });
  store.setChoice("dark");
  expect(isDark()).toBe(true);
});

function Toggle({ store }: { store: ThemeStore }) {
  const { theme, choice, setChoice } = useTheme(store);
  return (
    <button
      type="button"
      onClick={() => setChoice(theme === "dark" ? "light" : "dark")}
    >
      {theme}, chosen: {choice}
    </button>
  );
}

test("useTheme renders the theme and follows changes from any source", async () => {
  const system = fakeWindow(false);
  const store = createThemeStore(system.target);
  store.start();
  render(<Toggle store={store} />);
  const button = screen.getByRole("button");
  expect(button).toHaveTextContent("light, chosen: system");
  act(() => system.setSystem(true));
  expect(button).toHaveTextContent("dark, chosen: system");
  await userEvent.click(button);
  expect(button).toHaveTextContent("light, chosen: light");
  expect(isDark()).toBe(false);
});
