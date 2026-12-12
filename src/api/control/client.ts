import type { Transport } from "../transport/transport";
import type { Options } from "./command";
import { executionCommands } from "./executions";
import { projectCommands } from "./projects";
import { getIdentity } from "./session";
import { sourceCommands } from "./sources";

// The governed commands that are typed so far, by their domain. The
// directory, grants, catalog governance, publication, sync, data and the
// audit log come with the pages that use them.
export function createControlClient(transport: Transport) {
  return {
    identity: (options?: Options) => getIdentity(transport, options),
    projects: projectCommands(transport),
    sources: sourceCommands(transport),
    executions: executionCommands(transport),
  };
}

export type ControlClient = ReturnType<typeof createControlClient>;
