import { createContext, use } from "react";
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
  readonly operations: OperationTracker;
}

export const ApiContext = createContext<Api | null>(null);

export function useApi(): Api {
  const api = use(ApiContext);
  if (!api) throw new Error("useApi needs an ApiProvider above it");
  return api;
}
