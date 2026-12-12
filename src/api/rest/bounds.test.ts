import { expect, test } from "vitest";
import { LIMITS } from "@/lib/limits";
import type { Range } from "@/lib/limits";
import { NAMES } from "@/lib/names";
import type { NameRule } from "@/lib/names";
import { BOUNDS } from "./bounds";

// The console's limits and name rules, held to the platform's API
// specification at the pinned commit. When a new pin changes a bound, this
// fails until src/lib follows.

type Bound = keyof typeof BOUNDS;

interface Stated {
  readonly pattern?: string;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: unknown;
  readonly minItems?: number;
  readonly maxItems?: number;
}

const stated = (name: Bound): Stated => BOUNDS[name];

// A range of the console's as the specification writes it.
const asStated = (range: Range): Stated => ({
  minimum: range.min,
  maximum: range.max,
  ...(range.default === undefined ? {} : { default: range.default }),
});

test("every range the console states is the specification's", () => {
  const ranges: readonly (readonly [Range, ...Bound[]])[] = [
    [LIMITS.page, "parameter.Limit"],
    [LIMITS.sql.rows, "StatementRun.max_rows"],
    [LIMITS.sql.timeoutMs, "StatementRun.timeout_ms"],
    [LIMITS.analytics.sessionSeconds, "AnalyticalSessionOpen.ttl_seconds"],
    [LIMITS.analytics.pinSeconds, "AnalyticalPinRequest.ttl_seconds"],
    [LIMITS.analytics.keep, "AnalyticalCollect.keep"],
    [LIMITS.analytics.query.rows, "AnalyticalQueryRun.max_rows"],
    [LIMITS.analytics.query.resultBytes, "AnalyticalQueryRun.max_bytes"],
    [LIMITS.analytics.query.timeoutMs, "AnalyticalQueryRun.timeout_ms"],
    [LIMITS.sync.intervalSeconds, "SyncSchedule.interval_seconds"],
    [LIMITS.sync.freshnessMs, "SyncContinuous.freshness_ms", "SyncContinuousSet.freshness_ms"],
    [LIMITS.sync.batchIntervalMs, "SyncContinuous.batch_interval_ms", "SyncContinuousSet.batch_interval_ms"],
    [LIMITS.sync.maxBytes, "SyncLimits.max_bytes", "SyncLimitsSet.max_bytes"],
    [LIMITS.sync.timeoutMs, "SyncLimits.timeout_ms", "SyncLimitsSet.timeout_ms"],
    [LIMITS.backups.everyHours, "BackupSchedule.every_hours", "BackupScheduleSet.every_hours"],
    [LIMITS.backups.keep, "BackupSchedule.keep", "BackupScheduleSet.keep"],
    [LIMITS.imports.numeric.precision, "ImportType.precision"],
    [LIMITS.imports.numeric.scale, "ImportType.scale"],
  ];
  for (const [range, ...names] of ranges)
    for (const name of names) expect(stated(name), name).toEqual(asStated(range));
});

test("every length and count the console states is the specification's", () => {
  const most: readonly (readonly [number, number | undefined, Bound])[] = [
    [LIMITS.sql.statementBytes, stated("SqlText").maxLength, "SqlText"],
    [LIMITS.sql.savedQueryTitleChars, stated("SavedQueryTitle").maxLength, "SavedQueryTitle"],
    [LIMITS.analytics.query.statementBytes, stated("AnalyticalQueryRun.sql").maxLength, "AnalyticalQueryRun.sql"],
    [LIMITS.rows.filters, stated("RowFilters").maxItems, "RowFilters"],
    [LIMITS.rows.filterValueChars, stated("RowFilters[].value").maxLength, "RowFilters[].value"],
    [LIMITS.project.descriptionChars, stated("Project.description").maxLength, "Project.description"],
    [LIMITS.project.descriptionChars, stated("ProjectUpdate.description").maxLength, "ProjectUpdate.description"],
    [LIMITS.imports.fileBytes, stated("ImportSourceCreate.size_bytes").maximum, "ImportSourceCreate.size_bytes"],
    [LIMITS.imports.fileNameChars, stated("ImportSourceCreate.name").maxLength, "ImportSourceCreate.name"],
    [LIMITS.imports.columns.max, stated("ImportCreate.columns").maxItems, "ImportCreate.columns"],
    [LIMITS.imports.columns.min, stated("ImportCreate.columns").minItems, "ImportCreate.columns"],
    [LIMITS.imports.identifierChars, stated("ImportCreate.table").maxLength, "ImportCreate.table"],
    [LIMITS.imports.identifierChars, stated("ImportColumn.name").maxLength, "ImportColumn.name"],
    [LIMITS.imports.nullStrings, stated("ImportSourceCreate.null_strings").maxItems, "ImportSourceCreate.null_strings"],
    [LIMITS.imports.nullStringChars, stated("ImportSourceCreate.null_strings[]").maxLength, "ImportSourceCreate.null_strings[]"],
    [LIMITS.backups.nameChars, stated("BackupName").maxLength, "BackupName"],
  ];
  for (const [ours, theirs, name] of most) expect(theirs, name).toBe(ours);
});

// Texts to try a rule with: every kind of character a name might be given,
// at the lengths around each limit.
const PIECES = ["a", "z", "A", "0", "9", "-", "_", " ", "/", ".", "é", "表", "\n", "\t", "pg_", "sb_", "neon", "cloud_", "supabricks_"];
const TRIED: string[] = ["", "😀"];
for (const first of PIECES)
  for (const middle of PIECES) for (const last of ["", "a", "-", "_", " "]) TRIED.push(first + middle + last);
for (const length of [39, 40, 41, 62, 63, 64, 65, 119, 120, 121])
  for (const piece of ["a", "é", "a-"]) TRIED.push(piece.repeat(Math.ceil(length / piece.length)).slice(0, length));

// What the specification accepts: its pattern, and its lengths in characters.
function accepts(name: Bound): (text: string) => boolean {
  const { pattern, minLength = 0, maxLength = Infinity } = stated(name);
  const shape = pattern === undefined ? null : new RegExp(pattern, "u");
  return (text) => {
    const length = [...text].length;
    return length >= minLength && length <= maxLength && (shape === null || shape.test(text));
  };
}

test("a name the console accepts is one the specification accepts", () => {
  const rules: readonly (readonly [NameRule, Bound, exact: boolean])[] = [
    // Narrower: the platform takes capitals and stores them as small letters.
    [NAMES.project, "ProjectName", false],
    [NAMES.database, "DatabaseName", false],
    [NAMES.branch, "BranchName", false],
    [NAMES.role, "RoleCreate.name", true],
    [NAMES.backup, "BackupName", true],
    [NAMES.savedQuery, "SavedQueryTitle", true],
    // Narrower: the specification gives a length, and the console also
    // refuses a control character.
    [NAMES.identifier, "ImportCreate.table", false],
    [NAMES.identifier, "ImportColumn.name", false],
  ];
  for (const [rule, name, exact] of rules) {
    const theirs = accepts(name);
    let passed = 0;
    for (const text of TRIED) {
      const ours = rule.pattern.test(text);
      if (ours) passed += 1;
      if (ours) expect(theirs(text), `${name} refuses ${JSON.stringify(text)}`).toBe(true);
      else if (exact) expect(theirs(text), `${name} accepts ${JSON.stringify(text)}`).toBe(false);
    }
    expect(passed, name).toBeGreaterThan(3);
  }
});

test("the three resource names are the specification's with small letters only", () => {
  for (const name of ["ProjectName", "DatabaseName", "BranchName"] as const)
    expect(stated(name).pattern?.replaceAll("a-zA-Z", "a-z")).toBe(NAMES.project.pattern.source);
  expect(stated("RoleCreate.name").pattern).toBe(NAMES.role.pattern.source);
});
