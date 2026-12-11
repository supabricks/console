import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { themeStore } from "@/lib/theme";
import "../ui/index.css";

// Entry of the new console. This is a placeholder until the shell exists. No
// shipped build contains it: the default build serves the current console in
// both profiles (see src/boot.ts).
document.title = "Supabricks console";

// Before the first render, so that no page is ever drawn in the wrong theme.
themeStore.start();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main className="mx-auto w-full max-w-[1240px] px-8 py-7">
      <h1 className="text-[1.6rem] leading-tight font-semibold tracking-tight">
        Supabricks console
      </h1>
      <p className="mt-1 text-muted-foreground">
        The new console is not built yet.
      </p>
    </main>
  </StrictMode>,
);
