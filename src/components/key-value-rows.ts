// What a KeyValueEditor edits, and what can be wrong with it.

export interface KeyValueRow {
  // Stays with the row while it is edited. Not shown and not saved.
  readonly id: string;
  readonly key: string;
  readonly value: string;
}

let made = 0;

// A new row, empty unless told otherwise.
export function keyValueRow(key = "", value = ""): KeyValueRow {
  made += 1;
  return { id: `row-${made}`, key, value };
}

// Rows for a map that was loaded.
export function keyValueRows(entries: Readonly<Record<string, string>>): KeyValueRow[] {
  return Object.entries(entries).map(([key, value]) => keyValueRow(key, value));
}

// The ids of rows whose key another row before or after them has too. A
// map cannot hold both, so one of them would be lost on saving.
export function duplicateKeys(rows: readonly KeyValueRow[]): ReadonlySet<string> {
  const seen = new Map<string, string[]>();
  for (const row of rows) {
    if (!row.key) continue;
    seen.set(row.key, [...(seen.get(row.key) ?? []), row.id]);
  }
  return new Set([...seen.values()].filter((ids) => ids.length > 1).flat());
}

// The map the rows stand for. Rows with no key are left out.
export function keyValueMap(rows: readonly KeyValueRow[]): Record<string, string> {
  return Object.fromEntries(rows.filter((row) => row.key).map((row) => [row.key, row.value]));
}
