// The platform's limits that a page shows or enforces, each once. A page
// never writes one of these numbers itself.
//
// Those the API specification states are held to it by a test
// (src/api/rest/bounds.test.ts), so a new pin that changes one fails the
// build until this file follows. The others are from the platform's source
// at the pinned commit, and are marked "source": nothing checks them but
// reading.

const KIB = 1024;
const MIB = 1024 * KIB;
const GIB = 1024 * MIB;

// What a number may be, and what it is when nothing is said.
export interface Range {
  readonly min: number;
  readonly max: number;
  readonly default?: number;
}

export const LIMITS = {
  // A page of any list of /api/v1.
  page: { min: 1, max: 200, default: 50 },

  sql: {
    // One statement, in bytes as it is sent, not in characters.
    statementBytes: 32_768,
    rows: { min: 1, max: 1_000, default: 200 },
    timeoutMs: { min: 100, max: 30_000, default: 10_000 },
    // Columns and rows together. More is a failure, not a shorter result. (source)
    resultBytes: 256 * KIB,
    // Saved queries in a project. (source)
    savedQueries: 100,
    savedQueryTitleChars: 120,
    // Open editor tabs: the console's own choice, not the platform's.
    tabs: 8,
  },

  rows: {
    // Conditions in one filter, and the length of a value in one.
    filters: 8,
    filterValueChars: 256,
  },

  branches: {
    // In a project, the suspended among them. The local overview also
    // reports it, as limits.active_branches. (source)
    active: 32,
  },

  connections: {
    // Through the gateway: for the installation, and for one branch. More
    // are dropped without a message. (source)
    installation: 256,
    branch: 64,
  },

  project: {
    descriptionChars: 500,
  },

  imports: {
    fileBytes: 100 * MIB,
    fileNameChars: 255,
    columns: { min: 1, max: 256 },
    // A table's or a column's name.
    identifierChars: 63,
    // Texts read as null, and the length of one.
    nullStrings: 16,
    nullStringChars: 64,
    numeric: { precision: { min: 1, max: 38 }, scale: { min: 0, max: 38 } },
  },

  analytics: {
    // Shared by SQL sessions, notebook kernels and the command line. (source)
    sessionSlots: 2,
    sessionSeconds: { min: 10, max: 3_600, default: 900 },
    pinSeconds: { min: 1, max: 86_400 },
    // Versions kept by a cleanup.
    keep: { min: 1, max: 100 },
    query: {
      statementBytes: 32_768,
      rows: { min: 1, max: 1_000, default: 200 },
      resultBytes: { min: 1_024, max: 262_144, default: 262_144 },
      timeoutMs: { min: 100, max: 30_000, default: 10_000 },
    },
  },

  sync: {
    // A schedule: from a minute to thirty days.
    intervalSeconds: { min: 60, max: 2_592_000 },
    freshnessMs: { min: 1_000, max: 300_000 },
    // Not above the freshness asked for.
    batchIntervalMs: { min: 200, max: 60_000 },
    maxBytes: { min: 16 * MIB, max: 16 * GIB },
    timeoutMs: { min: 10_000, max: 1_800_000 },
  },

  backups: {
    nameChars: 64,
    everyHours: { min: 1, max: 168 },
    keep: { min: 1, max: 30 },
  },

  // From here on, all from the platform's source.

  notebooks: {
    documentBytes: 8 * MIB,
    cells: 512,
    cellBytes: 512 * KIB,
    // The code of one run, which is not the size of a cell.
    runBytes: 65_536,
    // Under the project's notebooks folder.
    pathBytes: 256,
    files: 4_096,
  },

  environment: {
    requirementBytes: 1_024,
  },

  packages: {
    bytes: 300 * MIB,
    // What one upload request carries.
    chunkBytes: 24_576,
  },

  catalog: {
    publicationTables: { min: 1, max: 128 },
    // Bound in one project.
    sharedDatasets: 8,
  },

  governed: {
    // One saved SQL file or notebook, in bytes. A notebook is measured
    // with its outputs, though it is kept without them.
    // (source)
    sourceBytes: 32_768,
    // Tables of the catalog one run may read. (source)
    runDatasets: 8,
  },

  request: {
    // The body of one request to /api/v1, and of one to the older routes.
    bodyBytes: 60_000,
    // In the governed profile a request travels inside a command, and the
    // whole command is this at most.
    governedCommandBytes: 49_152,
  },
} as const;

// Whether a number is within a range.
export function within(value: number, range: Range): boolean {
  return Number.isFinite(value) && value >= range.min && value <= range.max;
}

// The nearest number that is.
export function clamp(value: number, range: Range): number {
  return Math.min(Math.max(value, range.min), range.max);
}
