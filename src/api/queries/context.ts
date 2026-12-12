import { createContext, use } from "react";
import type { ControlClient } from "../control/client";
import type { OperationTracker } from "../operations/tracker";
import type { RestClient } from "../rest/client";
import type { Profile, Transport } from "../transport/transport";
import type { WorkspaceClient } from "../workspace/client";

// What a page talks to the backend through. Made once, from the transport
// the console started with.
export interface Api {
  readonly profile: Profile;
  readonly transport: Transport;
  readonly rest: RestClient;
  readonly workspace: WorkspaceClient;
  // The governed commands. A local console has the client and no server
  // for it: every call is refused as not in this profile.
  readonly control: ControlClient;
  readonly operations: OperationTracker;
}

export const ApiContext = createContext<Api | null>(null);

export function useApi(): Api {
  const api = use(ApiContext);
  if (!api) throw new Error("useApi needs an ApiProvider above it");
  return api;
}
