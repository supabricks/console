import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // "@/x" is src/x, as in tsconfig.app.json.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  build: {
    target: "es2022",
    sourcemap: false,
    // A font must stay a file: the policy's font-src is 'self', which refuses
    // a font inlined in the stylesheet as a data: URL. Vite would inline the
    // subsets smaller than 4 KB. Everything else keeps the default.
    assetsInlineLimit: (file) => (file.endsWith(".woff2") ? false : undefined),
  },
});
