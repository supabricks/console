import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

// Entry of the new console. This is a placeholder until the shell exists. No
// shipped build contains it: the default build serves the current console in
// both profiles (see src/boot.ts).
document.title = "Supabricks console";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main>
      <h1>Supabricks console</h1>
      <p>The new console is not built yet.</p>
    </main>
  </StrictMode>,
);
