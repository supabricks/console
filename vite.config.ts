import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// Which console serves which profile (see src/boot.ts):
//   current   the current console in both profiles. The default, and what ships.
//   cutover1  the new console locally, the current console when governed.
//   new       the new console in both profiles.
const apps = process.env.CONSOLE_APPS ?? "current";
if (!["current", "cutover1", "new"].includes(apps))
  throw new Error(
    `CONSOLE_APPS must be current, cutover1 or new, not "${apps}"`,
  );

export default defineConfig({
  define: {
    __LOCAL_IS_CURRENT__: JSON.stringify(apps === "current"),
    __GOVERNED_IS_CURRENT__: JSON.stringify(apps !== "new"),
  },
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
