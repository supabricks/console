import { QueryClientProvider } from "@tanstack/react-query";
import { useMemo } from "react";
import type { ReactNode } from "react";
import { AccessContext } from "../capabilities/context";
import type { Access } from "../capabilities/context";
import { createControlClient } from "../control/client";
import { createRestClient } from "../rest/client";
import type { Transport } from "../transport/transport";
import { createWorkspaceClient } from "../workspace/client";
import type { Queries } from "./client";
import { ApiContext } from "./context";
import type { Api } from "./context";

export interface ApiProviderProps {
  transport: Transport;
  queries: Queries;
  // Governed: the person's role in the open project, and whether they
  // administer the installation.
  access?: Access | undefined;
  children: ReactNode;
}

// Gives everything under it the clients and the query cache.
export function ApiProvider({ transport, queries, access, children }: ApiProviderProps) {
  const api = useMemo<Api>(
    () => ({
      profile: transport.profile,
      transport,
      rest: createRestClient(transport),
      workspace: createWorkspaceClient(transport),
      control: createControlClient(transport),
      operations: queries.operations,
    }),
    [transport, queries],
  );
  return (
    <ApiContext value={api}>
      <AccessContext value={access ?? null}>
        <QueryClientProvider client={queries.client}>{children}</QueryClientProvider>
      </AccessContext>
    </ApiContext>
  );
}
