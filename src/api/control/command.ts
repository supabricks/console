import type { Transport } from "../transport/transport";

// The commands of a governed server: POST /auth/v1/control, one command at
// a time, tagged by `action`. Each function here is one command, with the
// fields the server reads and the answer it gives; a feature calls the
// function and never builds the command.
//
// The server refuses a command with a field it does not know, at any depth,
// so every function names the fields it sends.
//
// A refusal says nothing of its cause. A role that is too low, a policy
// that has changed, a key used before for something else, a name that is
// not valid, an ID that does not exist: each is the same 403 with the same
// sentence. So after a refusal the thing to do is read again what the
// command depended on (the project's policy revision, the source's head)
// and compare.
//
// The commands exist in the governed profile only. The local transport
// refuses them with `unavailable_in_profile`.

export interface Options {
  // Gives the call up: the page that asked has gone.
  readonly signal?: AbortSignal | undefined;
  // How long to wait, where the surface's own time is not right.
  readonly deadlineMs?: number | undefined;
}

// What every change carries.
export interface Fence {
  // The project's policy revision, as last read. A change is refused when
  // it has moved: a role or grant changed, or someone was disabled.
  readonly expected_policy: number;
  // Made when the person confirmed. The same key with the same fields is
  // answered with what the first one was answered, and nothing is done
  // twice; the same key with other fields is refused. One to 128 bytes.
  readonly key: string;
}

export async function control<T>(
  transport: Transport,
  command: Readonly<Record<string, unknown>> & { readonly action: string },
  options: Options = {},
): Promise<T> {
  const reply = await transport.request<T>({
    surface: "control",
    command,
    signal: options.signal,
    deadlineMs: options.deadlineMs,
  });
  return reply.data;
}
