import type { Transport } from "../transport/transport";
import { control } from "./command";
import type { Fence, Options } from "./command";

// A project as the control commands know it: by its deployment's ID, a UUID
// with its hyphens. /api/v1 calls the same project `prj_` and that UUID
// without them.
export interface ControlProject {
  deployment_id: string;
  name: string;
  target: string;
  // What every change to the project is fenced by.
  policy_revision: number;
  workload_launch_enabled: boolean;
  isolated_execution: string;
}

export type Role = "viewer" | "editor" | "administrator";

// Who a role or a grant is given to.
export type Subject = { kind: "principal"; id: string } | { kind: "group"; id: string };

// What a person may do with code, beyond their role: run it, stop anyone's
// run, or run one revision as a service.
export type Grant = "execute" | "stop_any" | "act_as";

export type DataCapability =
  | "read"
  | "write"
  | "ddl"
  | "copy_source"
  | "receive"
  | "share"
  | "manage_sync"
  | "execute_sync"
  | "read_sync";

// Everything that says who may do what in a project. Any viewer reads all
// of it. A subject here is text, "principal:<id>" or "group:<id>", and
// comes without a name: names are in the directory, which only an
// installation administrator reads.
export interface Policy {
  deployment_id: string;
  policy_revision: number;
  roles: { subject: string; role: Role }[];
  grants: {
    subject: string;
    capability: Grant;
    // Both empty unless the capability is "act_as".
    effective_principal: string;
    source_revision: string;
  }[];
  data_grants: { branch: string; subject: string; capability: DataCapability }[];
}

// A subject as a policy writes it.
export const subjectText = (subject: Subject): string => `${subject.kind}:${subject.id}`;

export interface SetRole extends Fence {
  subject: Subject;
  // Null takes the subject's role away.
  role: Role | null;
}

export function projectCommands(transport: Transport) {
  return {
    // The projects the person has a role in. An installation administrator
    // with no role in a project does not see it here.
    async list(options?: Options): Promise<ControlProject[]> {
      const reply = await control<{ projects: ControlProject[] }>(transport, { action: "projects" }, options);
      return reply.projects;
    },
    get: (deployment: string, options?: Options) =>
      control<ControlProject>(transport, { action: "project", deployment }, options),
    policy: (deployment: string, options?: Options) =>
      control<Policy>(transport, { action: "policy", deployment }, options),
    // Needs the administrator role. Answers with the policy as it is after
    // the change, one revision on. Every run of the project that was
    // admitted and has not ended is stopped by it.
    setRole: (deployment: string, change: SetRole, options?: Options) =>
      control<Policy>(
        transport,
        {
          action: "set_role",
          deployment,
          subject: { kind: change.subject.kind, id: change.subject.id },
          role: change.role,
          expected_policy: change.expected_policy,
          key: change.key,
        },
        options,
      ),
  };
}
