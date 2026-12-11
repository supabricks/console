import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cspPatches } from "./scripts/csp-patches.mjs";

export default defineConfig({
  // cspPatches: no dependency adds a <style> element at run time.
  plugins: [cspPatches(), react(), tailwindcss()],
  resolve: {
    alias: {
      // "@/x" is src/x, as in tsconfig.app.json.
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // The same, for the one package that would add a <style> element to
      // lock scrolling behind an overlay.
      "react-style-singleton": fileURLToPath(
        new URL("./src/lib/style-singleton.ts", import.meta.url),
      ),
    },
  },
  build: {
    target: "es2022",
    sourcemap: false,
    // A font must stay a file: the policy's font-src is 'self', which refuses
    // a font inlined in the stylesheet as a data: URL. Vite would inline the
    // subsets smaller than 4 KB. Everything else keeps the default.
    assetsInlineLimit: (file) => (file.endsWith(".woff2") ? false : undefined),
  },
});
