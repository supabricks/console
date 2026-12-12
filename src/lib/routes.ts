// The addresses of the console's pages, built in one place. A link is made
// with these and never written out, so a page that moves is changed here,
// and a link from one tool to another carries what was selected: the table
// open in the table editor is the table the SQL editor starts on.
//
// An address is the part after "#": the console is served without a
// fallback page, so its router works in the fragment. What a page is
// showing (which table, which saved query) is in the address too, after a
// "?", still inside the fragment: the server refuses a real query string.
//
// Things are addressed by name, as a person reads them
// ("/databases/app/branches"). A page resolves a name to an ID through the
// list it already has. The addresses are the prototype's, so a page and its
// screenshot have the same one.

// An address for the router.
export type Route = `/${string}`;

// Which database and branch a data tool is on. Left out, the tool keeps
// the ones the switchers have.
export interface Place {
  readonly database?: string | undefined;
  readonly branch?: string | undefined;
}

// A table, a view or another object of a branch.
export interface ObjectPlace extends Place {
  readonly schema?: string | undefined;
  readonly name?: string | undefined;
}

export const DATABASE_TABS = ["overview", "connect", "compute", "roles", "extensions", "backups", "settings"] as const;
export type DatabaseTab = (typeof DATABASE_TABS)[number];

export const PIPELINE_TABS = ["overview", "runs", "tables", "settings"] as const;
export type PipelineTab = (typeof PIPELINE_TABS)[number];

export const DEFINITION_TABS = ["definition", "files", "deploy", "package"] as const;
export type DefinitionTab = (typeof DEFINITION_TABS)[number];

export const CATALOG_TABS = ["explorer", "publications", "shared"] as const;
export type CatalogTab = (typeof CATALOG_TABS)[number];

export const ACCESS_TABS = ["roles", "data", "runs", "catalog", "audit"] as const;
export type AccessTab = (typeof ACCESS_TABS)[number];

export const ADMIN_TABS = ["people", "groups", "services", "audit", "settings"] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];

const part = (value: string) => encodeURIComponent(value);

// What a page is showing, after the "?". Parts that are left out, or
// empty, are not written.
function showing(values: Readonly<Record<string, string | undefined>>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== "") search.set(key, value);
  const text = search.toString();
  return text === "" ? "" : `?${text}`;
}

// A page with tabs: its first tab is the page's own address.
const tabbed = <Tab extends string>(base: Route, tabs: readonly Tab[], tab: Tab | undefined): Route =>
  tab === undefined || tab === tabs[0] ? base : `${base}/${tab}`;

const place = ({ database, branch }: Place) => ({ db: database, branch });
const object = ({ schema, name, ...where }: ObjectPlace) => ({ ...place(where), schema, name });

export const routes = {
  // ---- Project ----
  overview: (): Route => "/overview",
  // The projects of the installation.
  home: (): Route => "/home",
  definition: (tab?: DefinitionTab): Route => tabbed("/project", DEFINITION_TABS, tab),
  settings: (): Route => "/settings",

  // ---- Databases ----
  databases: (): Route => "/databases",
  database: (name: string, tab?: DatabaseTab): Route => tabbed(`/databases/${part(name)}`, DATABASE_TABS, tab),
  branches: (where: Pick<Place, "database"> = {}): Route => `/branches${showing({ db: where.database })}`,

  // ---- Data tools ----
  tables: (where: ObjectPlace = {}): Route => `/tables${showing(object(where))}`,
  explorer: (where: ObjectPlace = {}): Route => `/explorer${showing(object(where))}`,
  // The editor on a branch: with a saved query open, or started on a table.
  sql: (where: ObjectPlace & { readonly saved?: string | undefined } = {}): Route =>
    `/sql${showing({ ...object(where), saved: where.saved })}`,
  imports: (): Route => "/import",
  newImport: (where: Place = {}): Route => `/import/new${showing(place(where))}`,

  // ---- Sync and analytics ----
  pipelines: (): Route => "/sync",
  newPipeline: (where: Place = {}): Route => `/sync/new${showing(place(where))}`,
  pipeline: (id: string, tab?: PipelineTab): Route => tabbed(`/sync/${part(id)}`, PIPELINE_TABS, tab),
  // The Spark editor, on a pipeline's data at a version.
  analyticsSql: (where: { readonly pipeline?: string | undefined; readonly version?: string | undefined } = {}): Route =>
    `/analytics/sql${showing(where)}`,
  versions: (where: { readonly pipeline?: string | undefined } = {}): Route => `/analytics/versions${showing(where)}`,
  sessions: (): Route => "/analytics/sessions",

  // ---- Notebooks and the catalog ----
  notebooks: (): Route => "/notebooks",
  // A notebook by its path under the project's notebooks folder.
  notebook: (path: string): Route => `/notebooks/open/${path.split("/").map(part).join("/")}`,
  environment: (): Route => "/notebooks/environment",
  catalog: (tab?: CatalogTab, where: { readonly table?: string | undefined } = {}): Route =>
    `${tabbed("/catalog", CATALOG_TABS, tab)}${showing(where)}`,

  // ---- Access and administration (governed) ----
  access: (tab?: AccessTab): Route => tabbed("/access", ACCESS_TABS, tab),
  admin: (tab?: AdminTab): Route => tabbed("/admin", ADMIN_TABS, tab),
} as const;

// What an address says the page is showing: the reverse of the above. A
// page reads its selection with this and nothing else, so that a link made
// by `routes` and the page that receives it cannot disagree about a name.
export function placeOf(search: string | URLSearchParams): ObjectPlace & { readonly saved?: string } {
  const read = typeof search === "string" ? new URLSearchParams(search) : search;
  const found: Record<string, string> = {};
  for (const [key, to] of [
    ["db", "database"],
    ["branch", "branch"],
    ["schema", "schema"],
    ["name", "name"],
    ["saved", "saved"],
  ] as const) {
    const value = read.get(key);
    if (value !== null && value !== "") found[to] = value;
  }
  return found;
}

// The address as a link's `href`, for an anchor the router does not make.
export const hrefOf = (route: Route): string => `#${route}`;
