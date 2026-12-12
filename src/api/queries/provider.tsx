import { QueryClientProvider } from "@tanstack/react-query";
import { useMemo } from "react";
import type { ReactNode } from "react";
import { createRestClient } from "../rest/client";
import type { Transport } from "../transport/transport";
import { createWorkspaceClient } from "../workspace/client";
import type { Queries } from "./client";
import { ApiContext } from "./context";
import type { Api } from "./context";

export interface ApiProviderProps {
  transport: Transport;
  queries: Queries;
  children: ReactNode;
}

// Gives everything under it the clients and the query cache.
export function ApiProvider({ transport, queries, children }: ApiProviderProps) {
  const api = useMemo<Api>(
    () => ({
      profile: transport.profile,
      transport,
      rest: createRestClient(transport),
      workspace: createWorkspaceClient(transport),
      operations: queries.operations,
    }),
    [transport, queries],
  );
  return (
    <ApiContext value={api}>
      <QueryClientProvider client={queries.client}>{children}</QueryClientProvider>
    </ApiContext>
  );
}
