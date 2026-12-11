import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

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
  plugins: [react()],
  build: { target: "es2022", sourcemap: false },
});
