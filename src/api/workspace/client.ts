import type { Transport } from "../transport/transport";
import { catalogCommands } from "./catalog";
import type { Options } from "./command";
import { environmentCommands } from "./environment";
import { notebookCommands } from "./notebooks";
import { getOverview } from "./overview";
import { projectCommands } from "./project";

// Every older command, by its domain.
export function createWorkspaceClient(transport: Transport) {
  return {
    overview: (options?: Options) => getOverview(transport, options),
    notebooks: notebookCommands(transport),
    environment: environmentCommands(transport),
    catalog: catalogCommands(transport),
    project: projectCommands(transport),
  };
}

export type WorkspaceClient = ReturnType<typeof createWorkspaceClient>;
