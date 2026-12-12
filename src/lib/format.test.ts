import { afterEach, expect, test } from "vitest";
import { setClock } from "./clock";
import {
  EMPTY,
  byteLength,
  formatBytes,
  formatCompact,
  formatCount,
  formatDate,
  formatDateTime,
  formatDuration,
  formatPercent,
  formatRelative,
  isPast,
  timeOf,
} from "./format";

let restore = () => {};
afterEach(() => restore());

test("a count has its thousands apart", () => {
  expect(formatCount(0)).toBe("0");
  expect(formatCount(999)).toBe("999");
  expect(formatCount(1_000)).toBe("1,000");
  expect(formatCount(2_840_112)).toBe("2,840,112");
  expect(formatCount(-12_480)).toBe("-12,480");
  expect(formatCount(1_234.6)).toBe("1,235");
});

test("a large number is written in few characters", () => {
  expect(formatCompact(640)).toBe("640");
  expect(formatCompact(1_000)).toBe("1K");
  expect(formatCompact(12_480)).toBe("12.5K");
  expect(formatCompact(184_302)).toBe("184K");
  expect(formatCompact(2_840_112)).toBe("2.8M");
  // What would be written as 1,000 of a unit is 1 of the next.
  expect(formatCompact(999_950)).toBe("1M");
  expect(formatCompact(-3_500_000_000)).toBe("-3.5B");
});

test("a size is in the units the platform's limits are in", () => {
  expect(formatBytes(0)).toBe("0 B");
  expect(formatBytes(1_023)).toBe("1023 B");
  expect(formatBytes(1_024)).toBe("1 KiB");
  expect(formatBytes(1_536)).toBe("1.5 KiB");
  expect(formatBytes(262_144)).toBe("256 KiB");
  expect(formatBytes(100 * 1024 * 1024)).toBe("100 MiB");
  expect(formatBytes(59_596_800)).toBe("56.8 MiB");
  expect(formatBytes(16 * 1024 ** 3)).toBe("16 GiB");
  expect(formatBytes(1024 ** 2 - 1)).toBe("1 MiB");
  expect(formatBytes(5 * 1024 ** 5)).toBe("5120 TiB");
  expect(formatBytes(-1)).toBe(EMPTY);
});

test("a share is a percentage", () => {
  expect(formatPercent(0.8)).toBe("80%");
  expect(formatPercent(0.1234, 1)).toBe("12.3%");
  expect(formatPercent(1)).toBe("100%");
});

test("a duration has two units at most", () => {
  expect(formatDuration(0)).toBe("0 ms");
  expect(formatDuration(850)).toBe("850 ms");
  expect(formatDuration(1_000)).toBe("1 s");
  expect(formatDuration(12_400)).toBe("12.4 s");
  expect(formatDuration(59_940)).toBe("59.9 s");
  // Not "60 s".
  expect(formatDuration(59_960)).toBe("1 min");
  expect(formatDuration(200_000)).toBe("3 min 20 s");
  expect(formatDuration(3_600_000)).toBe("1 h");
  expect(formatDuration(7_500_000)).toBe("2 h 5 min");
  expect(formatDuration(86_400_000)).toBe("1 d");
  expect(formatDuration(3 * 86_400_000 + 4 * 3_600_000)).toBe("3 d 4 h");
  expect(formatDuration(-5)).toBe(EMPTY);
});

test("a value that is not there is a dash, whatever it was to be", () => {
  for (const format of [formatCount, formatCompact, formatBytes, formatPercent, formatDuration]) {
    expect(format(null)).toBe(EMPTY);
    expect(format(undefined)).toBe(EMPTY);
    expect(format(Number.NaN)).toBe(EMPTY);
  }
  for (const format of [formatDate, formatDateTime, formatRelative]) {
    expect(format(null)).toBe(EMPTY);
    expect(format("")).toBe(EMPTY);
    expect(format("not a time")).toBe(EMPTY);
  }
});

test("a moment is read from the API's text, a number or a date", () => {
  expect(timeOf("2026-10-09T12:00:00Z")).toBe(Date.UTC(2026, 9, 9, 12));
  expect(timeOf("2026-10-09T14:00:00+02:00")).toBe(Date.UTC(2026, 9, 9, 12));
  expect(timeOf(5)).toBe(5);
  expect(timeOf(new Date(7))).toBe(7);
  expect(timeOf("soon")).toBeNull();
});

test("a date is written year first, in UTC where it says so and in the reader's time where it does not", () => {
  const moment = "2026-10-09T23:05:09Z";
  expect(formatDate(moment, { utc: true })).toBe("2026-10-09");
  expect(formatDateTime(moment, { utc: true })).toBe("2026-10-09 23:05 UTC");
  expect(formatDateTime(moment, { utc: true, seconds: true })).toBe("2026-10-09 23:05:09 UTC");
  // The reader's own time, whatever zone the tests run in.
  const local = new Date(2026, 0, 5, 7, 8, 9);
  expect(formatDate(local)).toBe("2026-01-05");
  expect(formatDateTime(local)).toBe("2026-01-05 07:08");
  expect(formatDateTime(local, { seconds: true })).toBe("2026-01-05 07:08:09");
});

test("how long ago is told against the one clock", () => {
  const at = Date.UTC(2026, 9, 9, 12);
  restore = setClock(() => at);
  const ago = (ms: number) => formatRelative(at - ms);
  expect(ago(0)).toBe("just now");
  expect(ago(44_000)).toBe("just now");
  expect(ago(45_000)).toBe("1 minute ago");
  expect(ago(5 * 60_000)).toBe("5 minutes ago");
  expect(ago(59 * 60_000 + 59_000)).toBe("59 minutes ago");
  expect(ago(3_600_000)).toBe("1 hour ago");
  expect(ago(23 * 3_600_000)).toBe("23 hours ago");
  expect(ago(86_400_000)).toBe("1 day ago");
  expect(ago(3 * 86_400_000)).toBe("3 days ago");
  expect(ago(45 * 86_400_000)).toBe("1 month ago");
  expect(ago(400 * 86_400_000)).toBe("1 year ago");
  // What is to come: an expiry.
  expect(formatRelative(at + 10_000)).toBe("in a moment");
  expect(formatRelative(at + 3 * 86_400_000)).toBe("in 3 days");
  expect(formatRelative("2026-10-09T14:00:00Z")).toBe("in 2 hours");
  // Against a time that is given: a component passes useNow().
  expect(formatRelative(at, at + 120_000)).toBe("2 minutes ago");
});

test("whether a moment has passed is told against the one clock", () => {
  restore = setClock(() => Date.UTC(2026, 9, 9, 12));
  expect(isPast("2026-10-09T11:59:59Z")).toBe(true);
  expect(isPast("2026-10-09T12:00:01Z")).toBe(false);
  // No expiry is not an expiry that has passed.
  expect(isPast(null)).toBe(false);
});

test("a text's length as it is sent is in bytes", () => {
  expect(byteLength("select 1")).toBe(8);
  expect(byteLength("café")).toBe(5);
  expect(byteLength("表")).toBe(3);
});
