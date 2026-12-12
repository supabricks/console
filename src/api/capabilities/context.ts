import { createContext } from "react";
import type { Asking } from "./availability";

// What a governed console knows of the person: their role in the project
// that is open, and whether they administer the installation. The governed
// shell gives it; a local console has none, and its owner can do everything.
export type Access = Pick<Asking, "role" | "installationAdmin">;

// Where a governed console learns both: the project as /api/v1 gives it,
// whose `my_role` counts the roles of the person's groups, and the answer
// to who they are. A policy's own list of roles does not say which groups
// a person is in.
export function governedAccess(
  project: { readonly my_role: Access["role"] },
  identity: { readonly realm_administrator: boolean },
): Access {
  return { role: project.my_role, installationAdmin: identity.realm_administrator };
}

export const AccessContext = createContext<Access | null>(null);
