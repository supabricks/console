// The console's theme: light or dark.
//
// It follows the system setting until the person chooses a theme, and the
// choice lasts until the page is reloaded. Nothing is stored: the console
// keeps nothing in the browser, and the local console's address changes
// each time its server starts, so storage would not persist anyway.
//
// The theme is the class "dark" on <html>, which the token stylesheet
// (src/ui/index.css) reads.
import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark";
// What the person chose. "system" means no choice: follow the system setting.
export type ThemeChoice = Theme | "system";

export interface ThemeState {
  readonly theme: Theme;
  readonly choice: ThemeChoice;
}

export interface ThemeStore {
  // Apply the theme now and keep following the system setting. Call it
  // before the first render. Returns a function that stops following.
  start(): () => void;
  getState(): ThemeState;
  setChoice(choice: ThemeChoice): void;
  subscribe(listener: () => void): () => void;
}

const SYSTEM_DARK = "(prefers-color-scheme: dark)";

export function createThemeStore(target: Window = window): ThemeStore {
  // A browser without matchMedia is treated as a light system.
  const system = target.matchMedia?.(SYSTEM_DARK);
  const resolve = (choice: ThemeChoice): Theme =>
    choice === "system" ? (system?.matches ? "dark" : "light") : choice;

  let state: ThemeState = { theme: resolve("system"), choice: "system" };
  const listeners = new Set<() => void>();

  const apply = () =>
    target.document.documentElement.classList.toggle(
      "dark",
      state.theme === "dark",
    );
  const update = (choice: ThemeChoice) => {
    const theme = resolve(choice);
    if (theme === state.theme && choice === state.choice) return;
    state = { theme, choice };
    apply();
    for (const listener of listeners) listener();
  };

  return {
    start() {
      update(state.choice);
      apply();
      const follow = () => update(state.choice);
      system?.addEventListener("change", follow);
      return () => system?.removeEventListener("change", follow);
    },
    getState: () => state,
    setChoice: update,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

// The theme of this page.
export const themeStore = createThemeStore();

// The current theme and choice, and a way to change the choice.
export function useTheme(store: ThemeStore = themeStore): ThemeState & {
  setChoice(choice: ThemeChoice): void;
} {
  const state = useSyncExternalStore(store.subscribe, store.getState);
  return { ...state, setChoice: store.setChoice };
}
