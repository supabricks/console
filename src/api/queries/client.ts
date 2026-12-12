import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";
import type { OperationReporter } from "../operations/family";
import { createOperationTracker } from "../operations/tracker";
import type { OperationTracker } from "../operations/tracker";
import { ApiProblem, sessionLost } from "../problem";
import type { Transport } from "../transport/transport";
import { invalidation } from "./hooks";

// The query cache and its rules. One is made when the console starts.

// How long what was read is shown without asking again. Short: it is there
// so that moving between pages that read the same thing asks once.
export const STALE_MS = 5_000;

// A read that got no answer is asked once more. One that was answered, with
// anything, is not: the answer would be the same. A change is never sent
// again by anything here.
export function retryRead(failures: number, error: unknown): boolean {
  if (!(error instanceof ApiProblem)) return false;
  return failures < 1 && (error.code === "network" || error.code === "timeout");
}

export interface Queries {
  readonly client: QueryClient;
  // The long work the console is following.
  readonly operations: OperationTracker;
  // A session is open again: the next loss is told again.
  resume(): void;
  // Stops listening to the transport, and following operations.
  dispose(): void;
}

export interface QueriesOptions {
  readonly transport: Transport;
  // Told once when the session is found gone, by any read or change, after
  // the cache has been emptied. The shell shows the signed-out screen.
  readonly onSessionLost: (problem: ApiProblem) => void;
  // Where what is said of long work goes. The shell's raises toasts.
  readonly reporter?: OperationReporter | undefined;
}

export function createQueries({ transport, onSessionLost, reporter }: QueriesOptions): Queries {
  let lost = false;
  const lose = (problem: ApiProblem) => {
    if (lost) return;
    lost = true;
    // Nothing that was read belongs to whoever signs in next.
    void client.cancelQueries();
    client.clear();
    operations.clear();
    onSessionLost(problem);
  };
  // The transport tells of a 401 from any call. A problem made above it,
  // such as an overview this console cannot read, is seen here.
  const seen = (error: unknown) => {
    if (error instanceof ApiProblem && sessionLost(error)) lose(error);
  };
  const client = new QueryClient({
    queryCache: new QueryCache({ onError: seen }),
    mutationCache: new MutationCache({ onError: seen }),
    defaultOptions: {
      queries: {
        // The library's own rule is to wait while the browser says it is
        // offline. The local console is on this machine, and a browser with
        // no network reaches it all the same.
        networkMode: "always",
        retry: retryRead,
        retryDelay: 1_000,
        staleTime: STALE_MS,
        // A tab that was hidden catches up when it is looked at again, and
        // asks nothing while it is not.
        refetchOnWindowFocus: true,
        refetchIntervalInBackground: false,
      },
      mutations: {
        networkMode: "always",
        retry: false,
      },
    },
  });
  const operations = createOperationTracker({ change: invalidation(client), reporter });
  const stop = transport.onSessionLost(lose);
  return {
    client,
    operations,
    resume: () => {
      lost = false;
    },
    dispose: () => {
      stop();
      operations.dispose();
    },
  };
}
