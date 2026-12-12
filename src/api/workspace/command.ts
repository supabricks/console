import type { Transport } from "../transport/transport";

// The older routes of the local console, for the domains /api/v1 does not
// have yet: notebooks, the Python environment, the catalog, and the project's
// definition, apply and packages. Each command here is one the daemon has,
// with the fields it reads and the answer it gives; a feature calls the
// function and never builds the command.
//
// The commands exist in the local profile only. On a governed server the
// transport refuses them with `unavailable_in_profile`.

export interface Options {
  // Gives the call up: the page that asked has gone.
  readonly signal?: AbortSignal | undefined;
  // How long to wait, where the command's own time is not right.
  readonly deadlineMs?: number | undefined;
}

// The daemon is given 120 s for a project command, and the console server
// 125 s for the route that carries it. Everything else has the surface's
// short deadline.
export const PROJECT_DEADLINE_MS = 130_000;

// One of the routes under /api.
export async function post<T>(
  transport: Transport,
  route: string,
  body: object,
  options: Options = {},
): Promise<T> {
  const reply = await transport.request<T>({
    surface: "workspace",
    method: "POST",
    route,
    body,
    signal: options.signal,
    deadlineMs: options.deadlineMs,
  });
  return reply.data;
}

// A command on /api/workspace.
export function command<T>(transport: Transport, body: object, options?: Options): Promise<T> {
  return post<T>(transport, "workspace", body, options);
}
