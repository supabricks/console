import type { Transport } from "../transport/transport";
import { control } from "./command";
import type { Fence, Options } from "./command";

// The code of a governed project: SQL files and notebooks, each kept as
// revisions. A revision is the hash of its contents, so the same contents
// are the same revision, and what runs is a revision and never a draft.

export type SourceKind = "sql" | "notebook";

export interface SourceHead {
  // The name: `NAMES.source`.
  asset: string;
  // The newest revision of it.
  revision: string;
  kind: SourceKind;
}

export interface Sources {
  sources: SourceHead[];
  policy_revision: number;
}

export interface Source {
  revision: string;
  asset: string;
  kind: SourceKind;
  // A notebook as JSON text, without its outputs.
  contents: string;
}

export interface SaveSource extends Fence {
  asset: string;
  kind: SourceKind;
  // At most `LIMITS.governed.sourceBytes`. A notebook is stored without its outputs, so
  // what is read back can differ from what was sent.
  contents: string;
  // The revision this was edited from, or null for a new asset. Refused
  // when someone has saved since.
  expected_head: string | null;
}

export interface SavedSource {
  revision: string;
  asset: string;
  policy_revision: number;
}

export function sourceCommands(transport: Transport) {
  return {
    list: (deployment: string, options?: Options) =>
      control<Sources>(transport, { action: "sources", deployment }, options),
    // Any revision that was ever saved, not only the newest.
    get: (deployment: string, revision: string, options?: Options) =>
      control<Source>(transport, { action: "source", deployment, revision }, options),
    // Needs the editor role.
    save: (deployment: string, save: SaveSource, options?: Options) =>
      control<SavedSource>(
        transport,
        {
          action: "save_source",
          deployment,
          asset: save.asset,
          kind: save.kind,
          contents: save.contents,
          expected_head: save.expected_head,
          expected_policy: save.expected_policy,
          key: save.key,
        },
        options,
      ),
  };
}
