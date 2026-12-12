import { expect, test } from "vitest";
import { LIMITS, clamp, within } from "./limits";
import type { Range } from "./limits";

test("a number is within a range or is brought into it", () => {
  const rows: Range = LIMITS.sql.rows;
  expect(within(1, rows)).toBe(true);
  expect(within(1_000, rows)).toBe(true);
  expect(within(0, rows)).toBe(false);
  expect(within(1_001, rows)).toBe(false);
  expect(within(Number.NaN, rows)).toBe(false);
  expect(clamp(0, rows)).toBe(1);
  expect(clamp(5_000, rows)).toBe(1_000);
  expect(clamp(200, rows)).toBe(200);
});

test("every range has its least below its most, and its default between", () => {
  const seen: string[] = [];
  const walk = (value: unknown, name: string) => {
    if (typeof value !== "object" || value === null) return;
    if ("min" in value && "max" in value) {
      const range = value as Range;
      seen.push(name);
      expect(range.min, name).toBeLessThanOrEqual(range.max);
      if (range.default !== undefined) expect(within(range.default, range), name).toBe(true);
      return;
    }
    for (const [key, inner] of Object.entries(value)) walk(inner, `${name}.${key}`);
  };
  walk(LIMITS, "LIMITS");
  expect(seen.length).toBeGreaterThan(15);
});
