import { now } from "./clock";

// How the console writes numbers, sizes, durations and times. One place, so
// the same value reads the same on every page.
//
// Nothing here asks the browser for its locale. The console is in English,
// a date is written year first so that it cannot be misread, and the output
// is the same in every browser and on every machine that runs the tests.

// What stands for a value that is not there.
export const EMPTY = "—";

type Maybe = number | null | undefined;
const missing = (value: Maybe): value is null | undefined =>
  value === null || value === undefined || !Number.isFinite(value);

const grouped = (text: string) => text.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

// A whole number with its thousands apart: 184,302.
export function formatCount(value: Maybe): string {
  if (missing(value)) return EMPTY;
  const whole = Math.round(value);
  return (whole < 0 ? "-" : "") + grouped(String(Math.abs(whole)));
}

// One decimal place, and none when it is zero or the number is large.
function short(value: number): string {
  if (value >= 100) return String(Math.round(value));
  const text = value.toFixed(1);
  return text.endsWith(".0") ? text.slice(0, -2) : text;
}

function scaled(value: number, step: number, units: readonly string[], gap: string): string {
  let index = 0;
  let rest = value;
  // By what it will be written as: 1,023.96 of one unit is 1 of the next.
  while (index < units.length - 1 && Number(short(rest)) >= step) {
    rest /= step;
    index += 1;
  }
  return `${short(rest)}${gap}${units[index] ?? ""}`;
}

// A large number in few characters, for a tile or an axis: 2.8M.
export function formatCompact(value: Maybe): string {
  if (missing(value)) return EMPTY;
  if (Math.abs(value) < 1000) return formatCount(value);
  return (value < 0 ? "-" : "") + scaled(Math.abs(value), 1000, ["", "K", "M", "B", "T"], "");
}

// A size in the units the platform's limits are stated in: 58.2 MiB.
export function formatBytes(value: Maybe): string {
  if (missing(value) || value < 0) return EMPTY;
  if (value < 1024) return `${Math.round(value)} B`;
  return scaled(value / 1024, 1024, ["KiB", "MiB", "GiB", "TiB"], " ");
}

// A share of a whole, given as a ratio: 0.8 is 80%.
export function formatPercent(ratio: Maybe, places = 0): string {
  if (missing(ratio)) return EMPTY;
  return `${(ratio * 100).toFixed(places)}%`;
}

// How long something took, or lasts, from milliseconds: 850 ms, 12.4 s,
// 3 min 20 s, 2 h 5 min, 3 d 4 h. Two units at most.
export function formatDuration(milliseconds: Maybe): string {
  if (missing(milliseconds) || milliseconds < 0) return EMPTY;
  if (milliseconds < 1000) return `${Math.round(milliseconds)} ms`;
  if (milliseconds < 59_950) return `${short(milliseconds / 1000)} s`;
  const seconds = Math.round(milliseconds / 1000);
  const pair = (large: number, largeUnit: string, small: number, smallUnit: string) =>
    small === 0 ? `${large} ${largeUnit}` : `${large} ${largeUnit} ${small} ${smallUnit}`;
  if (seconds < 3600) return pair(Math.floor(seconds / 60), "min", seconds % 60, "s");
  const minutes = Math.round(seconds / 60);
  if (minutes < 1440) return pair(Math.floor(minutes / 60), "h", minutes % 60, "min");
  const hours = Math.round(minutes / 60);
  return pair(Math.floor(hours / 24), "d", hours % 24, "h");
}

export type Moment = string | number | Date | null | undefined;

// A moment as milliseconds since the epoch, or null when it is not one. The
// API sends times as text.
export function timeOf(moment: Moment): number | null {
  if (moment === null || moment === undefined || moment === "") return null;
  const time = moment instanceof Date ? moment.getTime() : typeof moment === "number" ? moment : Date.parse(moment);
  return Number.isFinite(time) ? time : null;
}

const two = (value: number) => String(value).padStart(2, "0");

export interface TimeOptions {
  // In UTC, and saying so, where a time must mean the same to everyone who
  // reads it: an audit log. Left out, the reader's own time.
  readonly utc?: boolean;
  readonly seconds?: boolean;
}

// A day: 2026-10-09.
export function formatDate(moment: Moment, options: TimeOptions = {}): string {
  const time = timeOf(moment);
  if (time === null) return EMPTY;
  const date = new Date(time);
  return options.utc
    ? `${date.getUTCFullYear()}-${two(date.getUTCMonth() + 1)}-${two(date.getUTCDate())}`
    : `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// A moment: 2026-10-09 14:05, or 2026-10-09 14:05:09 UTC.
export function formatDateTime(moment: Moment, options: TimeOptions = {}): string {
  const time = timeOf(moment);
  if (time === null) return EMPTY;
  const date = new Date(time);
  const [hours, minutes, seconds] = options.utc
    ? [date.getUTCHours(), date.getUTCMinutes(), date.getUTCSeconds()]
    : [date.getHours(), date.getMinutes(), date.getSeconds()];
  const clock = `${two(hours)}:${two(minutes)}${options.seconds ? `:${two(seconds)}` : ""}`;
  return `${formatDate(time, options)} ${clock}${options.utc ? " UTC" : ""}`;
}

const AGES: readonly (readonly [limit: number, size: number, unit: string])[] = [
  [3_600_000, 60_000, "minute"],
  [86_400_000, 3_600_000, "hour"],
  [30 * 86_400_000, 86_400_000, "day"],
  [365 * 86_400_000, 30 * 86_400_000, "month"],
  [Infinity, 365 * 86_400_000, "year"],
];

// How long ago, or how far ahead, a moment is: "just now", "5 minutes ago",
// "in 3 days". Against the one clock unless another time is given; a
// component passes `useNow()` so that what it shows keeps up.
export function formatRelative(moment: Moment, at: number = now()): string {
  const time = timeOf(moment);
  if (time === null) return EMPTY;
  const gap = time - at;
  const size = Math.abs(gap);
  if (size < 45_000) return gap > 0 ? "in a moment" : "just now";
  for (const [limit, unit, name] of AGES) {
    if (size >= limit) continue;
    const count = Math.max(1, Math.floor(size / unit));
    const words = `${formatCount(count)} ${name}${count === 1 ? "" : "s"}`;
    return gap > 0 ? `in ${words}` : `${words} ago`;
  }
  return EMPTY;
}

// Whether a moment has passed, by the one clock.
export function isPast(moment: Moment, at: number = now()): boolean {
  const time = timeOf(moment);
  return time !== null && time <= at;
}

// How many bytes a text is when it is sent. The platform limits a statement
// and a requirement by bytes, not by characters.
export function byteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}
