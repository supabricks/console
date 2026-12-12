import { createContext } from "react";
import type { Asking } from "./availability";

// What a governed console knows of the person: their role in the project
// that is open, and whether they administer the installation. The governed
// shell gives it; a local console has none, and its owner can do everything.
export type Access = Pick<Asking, "role" | "installationAdmin">;

export const AccessContext = createContext<Access | null>(null);
