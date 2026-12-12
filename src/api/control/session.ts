import type { GovernedContext } from "../transport/governed";
import type { Transport } from "../transport/transport";
import { control } from "./command";
import type { Options } from "./command";

// The person, as the governed console shows them.
export interface Identity {
  identity: GovernedContext;
  // The name to show.
  label: string;
  // An installation administrator: the directory, data grants, catalog
  // governance and the audit log are theirs alone. It gives no role in any
  // project.
  realm_administrator: boolean;
  authorization: string;
}

export const getIdentity = (transport: Transport, options?: Options) =>
  control<Identity>(transport, { action: "workspace", command: { action: "context" } }, options);
