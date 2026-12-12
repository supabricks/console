import { expect, test } from "vitest";
import { NAMES, nameProblem } from "./names";

test("a name is empty, or breaks its rule, or is taken, or is fine", () => {
  expect(nameProblem("", NAMES.database)).toBe("empty");
  expect(nameProblem("Orders", NAMES.database)).toBe("pattern");
  expect(nameProblem("orders", NAMES.database, ["orders"])).toBe("taken");
  expect(nameProblem("orders", NAMES.database, (name) => name.startsWith("o"))).toBe("taken");
  expect(nameProblem("orders", NAMES.database, ["billing"])).toBeNull();
});

test("a project, a database and a branch have one rule, for create and for rename", () => {
  expect(NAMES.project).toBe(NAMES.database);
  expect(NAMES.branch).toBe(NAMES.database);
  const ok = ["a", "7", "app", "pr-482", "feature-loyalty-points", "a".repeat(40), "0-0"];
  const bad = ["-app", "app-", "App", "my_db", "feature/x", "a b", "a".repeat(41), "é"];
  for (const name of ok) expect(NAMES.branch.pattern.test(name), name).toBe(true);
  for (const name of bad) expect(NAMES.branch.pattern.test(name), name).toBe(false);
});

test("a role is a PostgreSQL name that is not one the platform keeps", () => {
  for (const name of ["app_rw", "_internal", "reporting2", "a".repeat(63)])
    expect(NAMES.role.pattern.test(name), name).toBe(true);
  for (const name of ["pg_read", "sb_x", "supabricks_admin", "neon", "neon_superuser", "cloud_admin", "2fast", "App", "a-b", "a".repeat(64)])
    expect(NAMES.role.pattern.test(name), name).toBe(false);
});

test("a title is up to 120 characters, counted as characters, and not only spaces", () => {
  const rule = NAMES.savedQuery;
  expect(rule.pattern.test("Revenue by region")).toBe(true);
  expect(rule.pattern.test("a".repeat(120))).toBe(true);
  expect(rule.pattern.test("a".repeat(121))).toBe(false);
  // One character each, though several bytes.
  expect(rule.pattern.test("表".repeat(120))).toBe(true);
  expect(rule.pattern.test("😀".repeat(120))).toBe(true);
  expect(rule.pattern.test("😀".repeat(121))).toBe(false);
  expect(rule.pattern.test("   ")).toBe(false);
  expect(rule.pattern.test(" x ")).toBe(true);
  expect(rule.pattern.test("two\nlines")).toBe(false);
  expect(rule.pattern.test("tab\there")).toBe(false);
});

test("a governed source is named in plain letters, digits and four marks", () => {
  const rule = NAMES.source;
  for (const name of ["daily.sql", "Weekly report-2.ipynb", "a", "_", "a".repeat(128)])
    expect(rule.pattern.test(name), name).toBe(true);
  for (const name of ["", "a".repeat(129), "reports/daily.sql", "résumé.sql", "tab\there", "semi;colon"])
    expect(rule.pattern.test(name), name).toBe(false);
});

test("a backup's name and an identifier are anything printable of the length", () => {
  expect(NAMES.backup.pattern.test("Before the migration (2)")).toBe(true);
  expect(NAMES.backup.pattern.test("a".repeat(65))).toBe(false);
  expect(NAMES.backup.pattern.test("bell\u0007")).toBe(false);
  expect(NAMES.identifier.pattern.test("Order Total")).toBe(true);
  expect(NAMES.identifier.pattern.test("a".repeat(64))).toBe(false);
  expect(NAMES.identifier.pattern.test("")).toBe(false);
});

test("every rule says in words what it is", () => {
  for (const [kind, rule] of Object.entries(NAMES)) {
    expect(rule.words.endsWith("."), kind).toBe(true);
    expect(rule.words).toMatch(/Up to \d+ characters/);
  }
});
