import type { Transport } from "../transport/transport";
import { command } from "./command";
import type { Options } from "./command";

// The catalog: the tables a project's branches have (metadata), the
// analytical versions it has published to the catalog (publications), and
// the publications of other projects it reads (shared datasets).
//
// The types are read from the daemon's source at the commit platform-api/
// is pinned to. Every ID is a UUID unless it says otherwise.

// ---- Metadata ----

// The catalog service, as much of it as the browser is told.
export interface CatalogHealth {
  mode: "local" | "external" | null;
  state: "disabled" | "starting" | "ready" | "failed" | "backoff" | "stopped" | "degraded" | "unavailable";
  ready: boolean;
}

export interface CatalogCapabilities {
  api_version: 1;
  profile: string;
  providers: string[];
  limits: {
    page_size: number;
    response_bytes: number;
    workers: number;
    retained_requests: number;
    request_retention_seconds: number;
    provider_request_ms: number;
    provider_retries: number;
    postgres_timeout_ms: number;
    tables: number;
    columns_per_table: number;
  };
  namespace_creation: boolean;
  uc_publication: boolean;
  cross_project_bindings: boolean;
  storage_access: boolean;
  governed_multiuser: boolean;
}

// Where in the catalog a project's publications go.
export interface CatalogNamespace {
  deployment_id: string;
  project_id: string;
  provider_id: string;
  metastore_id: string;
  catalog: string;
  schema: string;
  catalog_id: string | null;
  schema_id: string | null;
  // "indeterminate", "stale" and "collision" need a person: the daemon
  // refuses to go on from them.
  state:
    | "new"
    | "creating_catalog"
    | "catalog_ready"
    | "creating_schema"
    | "ready"
    | "indeterminate"
    | "stale"
    | "collision";
}

export interface AssetColumn {
  name: string;
  data_type: string;
  nullable: boolean;
  ordinal: number;
  comment?: string;
}

// A table of a branch: one in its PostgreSQL, or one in a published version
// of its analytical copy.
export interface CatalogAsset {
  id: string;
  project_id: string;
  deployment_id: string;
  branch_id: string;
  resource_key: string;
  // Not a UUID: "postgres:<installation>:<branch>" or "snapshot:<installation>".
  provider_id: string;
  provider: "postgres" | "supabricks_snapshot";
  kind: "postgres_table" | "delta_snapshot";
  incarnation: string;
  // The table's ID in the catalog, when its version is published.
  uc_object_id: string | null;
  // The quoted name: "schema"."name".
  alias: string;
  schema: string;
  name: string;
  columns: AssetColumn[];
  // What `expected_version` is compared with.
  version: string;
  publication_revision: number | null;
  epoch_id: string | null;
  source_revision: number | null;
  observed_at_ms: number;
  snapshot_at_ms: number | null;
  state: "active";
  comment?: string;
}

// Why a metadata request failed. `stale_version` and `schema_drift` are the
// answers to an `expected_version` that no longer holds, and to a page asked
// for after the tables changed: start again from the first page.
export interface CatalogFault {
  code:
    | "unavailable"
    | "not_found"
    | "identity_changed"
    | "name_collision"
    | "ambiguous_mutation"
    | "invalid_response"
    | "limit_exceeded"
    | "schema_drift"
    | "quoting_collision"
    | "stale_version";
  retryable: boolean;
  message: string;
}

// A metadata request is answered with a handle and polled. The daemon keeps
// a finished one for five minutes at most and the 32 latest; one it has
// forgotten is `not_found`. There is no cancel.
export interface MetadataRunning {
  api_version: 1;
  id: string;
  state: "running";
}
export interface MetadataComplete<Result> {
  api_version: 1;
  id: string;
  state: "complete";
  result: Result;
  catalog: CatalogHealth;
}
export interface MetadataFailed {
  api_version: 1;
  id: string;
  state: "failed";
  error: CatalogFault;
}
export type MetadataJob<Result> = MetadataRunning | MetadataComplete<Result> | MetadataFailed;

export interface AssetPage {
  assets: CatalogAsset[];
  // Goes back as `after`. Null on the last page.
  next: string | null;
  revision: string;
}

// What each request has as its result when it is complete.
export interface MetadataResults {
  list: AssetPage;
  describe: { asset: CatalogAsset; storage_access: boolean };
  resolve: { asset: CatalogAsset; storage_access: boolean };
  validate_source: { asset: CatalogAsset; valid: boolean; storage_access: boolean };
  namespace: { namespace: CatalogNamespace };
  ensure_namespace: { namespace: CatalogNamespace };
}

// A namespace that does not exist yet, or is not ready, is answered at once.
export interface NamespaceNow {
  api_version: 1;
  namespace: CatalogNamespace | null;
  catalog: CatalogHealth;
}

// ---- Publications ----

export interface CatalogColumn {
  name: string;
  type_name: string;
  type_text: string;
  type_json: string;
  nullable: boolean;
  position: number;
}

export interface CatalogTableBody {
  catalog_name: string;
  schema_name: string;
  name: string;
  table_type: string;
  data_source_format: string;
  columns: CatalogColumn[];
}

export interface PublicationTable {
  id: string;
  source_schema: string;
  source_name: string;
  body: CatalogTableBody;
  state: "planned" | "creating" | "registered" | "verified" | "deleted";
}

export type PublicationState = "registering" | "published" | "retiring" | "retired";

// A version of a branch's analytical copy, registered in the catalog.
//
// A publish is finished when `state` is "published"; an unpublish when it is
// "retired". A failure does not change `state`: it sets `error`, and the
// daemon does nothing more until `resume`. "retiring" with no error is
// waiting for readers to finish.
export interface Publication {
  id: string;
  deployment_id: string;
  project_id: string;
  branch_id: string;
  epoch_id: string;
  key: string;
  request_hash: string;
  preview_hash: string;
  source_revision: number;
  expected_binding_revision: number;
  // Set when the publish is committed.
  revision: number | null;
  namespace: CatalogNamespace;
  tables: PublicationTable[];
  state: PublicationState;
  // Null, or one fixed sentence: the browser is not told the cause.
  error: string | null;
  unpublish_key: string | null;
  unpublish_binding_revision: number | null;
  snapshot_at_ms: number | null;
  manifest_hash: string;
}

// What publishing a version would register. Its three fences go back with
// the publish, which is refused when any of them has moved.
export interface PublicationPreview {
  api_version: 1;
  deployment_id: string;
  project_id: string;
  branch_id: string;
  epoch_id: string;
  source_revision: number;
  binding_revision: number;
  namespace: CatalogNamespace;
  tables: { source_schema: string; source_name: string; body: CatalogTableBody }[];
  snapshot_at_ms: number | null;
  manifest_hash: string;
  retention: { durable: boolean; until: string; copies: boolean; view_bytes: number };
  // Sent back as it is. It cannot be worked out again from what is here.
  preview_hash: string;
}

export interface Publish {
  epoch_id: string;
  // Asking again with the same key and the same fields gives the same
  // publication; the same key with other fields is a conflict.
  key: string;
  expected_preview: string;
  expected_source_revision: number;
  expected_binding_revision: number;
}

// ---- Shared datasets ----

// A publication, as another project names it.
export interface DatasetTarget {
  deployment_id: string;
  provider_id: string;
  publication_id: string;
}

export interface Dataset {
  target: DatasetTarget;
  epoch_id: string;
  branch_id: string;
  revision: number;
  schema_sha256: string;
  content_sha256: string;
  snapshot_at_ms: number | null;
  catalog: string;
  tables: { schema: string; name: string; columns: CatalogColumn[] }[];
}

// A shared dataset this project reads, under the logical name its
// definition gives it.
export interface DatasetBinding {
  logical: string;
  owner: string | null;
  dataset: Dataset;
  // The publication's state, or "unavailable" when it cannot be read.
  state: PublicationState | "unavailable";
  retained: boolean;
}

export interface DatasetBindings {
  api_version: 1;
  deployment_id: string;
  bindings: DatasetBinding[];
  // The most shared datasets a project may read.
  limit: number;
}

// A publication a project could read, or one it owns.
export interface PublicationChoice {
  target: DatasetTarget;
  owner: string;
  branch_id: string;
  branch: string;
  epoch_id: string;
  revision: number | null;
  snapshot_at_ms: number | null;
  state: "registering" | "published" | "retiring";
  needs_attention: boolean;
  // The branch's current publication.
  head: boolean;
  binding_revision: number;
  table_count: number;
}

// A page of 50. `next` goes back as `after`.
export interface PublicationChoices {
  api_version: 1;
  items: PublicationChoice[];
  next: string | null;
}

// Who still reads a publication: what keeps an unpublish waiting.
export interface DatasetReferences {
  api_version: 1;
  publication_id: string;
  state: PublicationState;
  references: { binding: number; apply: number; session: number };
  holders: { kind: string | null; owner_id: string | null; logical: string | null }[];
  other_references: { primary_sessions: number; snapshot_leases: number; epoch_leases: number };
}

// Whether the owner has published something newer than what is read.
export interface DatasetUpdates {
  api_version: 1;
  logical: string;
  current: Dataset;
  available: Dataset | null;
  schema_changed: boolean;
  content_changed: boolean;
  adopted: boolean;
}

export function catalogCommands(transport: Transport) {
  const metadata = <T>(body: object, options?: Options) =>
    command<T>(transport, { action: "catalog_metadata", command: body }, options);
  const publication = <T>(body: object, options?: Options) =>
    command<T>(transport, { action: "catalog_publication", command: body }, options);
  const datasets = <T>(body: object, options?: Options) =>
    command<T>(transport, { action: "catalog_datasets", command: body }, options);
  return {
    metadata: {
      capabilities: (options?: Options) => metadata<CatalogCapabilities>({ action: "capabilities" }, options),
      health: (options?: Options) =>
        metadata<{ api_version: 1; deployment_id: string; catalog: CatalogHealth }>({ action: "health" }, options),
      namespace: (options?: Options) =>
        metadata<NamespaceNow | MetadataRunning>({ action: "namespace" }, options),
      // Makes the namespace where there is none. Asked again while it runs,
      // it answers with the same handle.
      ensureNamespace: () => metadata<MetadataRunning>({ action: "ensure_namespace" }),
      // `branch` is a name or an ID; left out, the branch the project has
      // selected. `limit` is 50 when left out and 100 at most.
      list: (page: { branch?: string; after?: string; limit?: number } = {}, options?: Options) =>
        metadata<MetadataRunning>({ action: "list", ...page }, options),
      describe: (id: string, options?: Options) => metadata<MetadataRunning>({ action: "describe", id }, options),
      resolve: (asset: { id: string; expected_version: string }, options?: Options) =>
        metadata<MetadataRunning>({ action: "resolve", ...asset }, options),
      validateSource: (asset: { id: string; expected_version: string }, options?: Options) =>
        metadata<MetadataRunning>({ action: "validate_source", ...asset }, options),
      // `request` says which request the handle is of, for the type of its
      // result. It is not sent.
      poll: <Request extends keyof MetadataResults>(_request: Request, id: string, options?: Options) =>
        metadata<MetadataJob<MetadataResults[Request]>>({ action: "poll", id }, options),
    },
    publication: {
      preview: (epoch_id: string, options?: Options) =>
        publication<PublicationPreview>({ action: "preview", epoch_id }, options),
      publish: async (publish: Publish): Promise<Publication> =>
        (await publication<{ publication: Publication }>({ action: "publish", ...publish })).publication,
      status: async (id: string, options?: Options): Promise<Publication> =>
        (await publication<{ publication: Publication }>({ action: "status", id }, options)).publication,
      // The branch's current publication, when it is published, and the
      // revision an unpublish or the next publish is fenced with.
      resolve: (branch?: string, options?: Options) =>
        publication<{ api_version: 1; binding_revision: number; publication: Publication | null }>(
          { action: "resolve", ...(branch === undefined ? {} : { branch }) },
          options,
        ),
      // Clears a publication's error, so that the daemon tries again.
      resume: async (id: string): Promise<Publication> =>
        (await publication<{ publication: Publication }>({ action: "resume", id })).publication,
      unpublish: async (unpublish: {
        id: string;
        key: string;
        expected_binding_revision: number;
      }): Promise<Publication> =>
        (await publication<{ publication: Publication }>({ action: "unpublish", ...unpublish })).publication,
    },
    datasets: {
      list: (options?: Options) => datasets<DatasetBindings>({ action: "list" }, options),
      // This project's own publications.
      owned: (after?: string, options?: Options) =>
        datasets<PublicationChoices>({ action: "owned", ...(after === undefined ? {} : { after }) }, options),
      // Every project's, in this installation.
      discover: (after?: string, options?: Options) =>
        datasets<PublicationChoices>({ action: "discover", ...(after === undefined ? {} : { after }) }, options),
      references: (target: DatasetTarget, options?: Options) =>
        datasets<DatasetReferences>({ action: "references", target }, options),
      describe: async (target: DatasetTarget, options?: Options): Promise<Dataset> =>
        (await datasets<{ dataset: Dataset }>({ action: "describe", target }, options)).dataset,
      updates: (logical: string, options?: Options) =>
        datasets<DatasetUpdates>({ action: "updates", logical }, options),
    },
  };
}
