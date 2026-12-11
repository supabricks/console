// Two rules every test must keep, checked after each test by setup.ts.

// The console keeps nothing in the browser. Returns what a test left behind.
export function storageLeft(): string[] {
  const left: string[] = [];
  for (const [name, store] of [
    ["localStorage", window.localStorage],
    ["sessionStorage", window.sessionStorage],
  ] as const)
    for (let index = 0; index < store.length; index++)
      left.push(`${name}: ${store.key(index)}`);
  if (document.cookie) left.push(`document.cookie: ${document.cookie}`);
  return left;
}

// A warning or an error on the browser console fails the qualification suite,
// so it fails a test too. React reports a state update outside act(), a
// missing key and an invalid prop this way.
const reported: string[] = [];

export function record(level: "error" | "warn", parts: unknown[]): void {
  reported.push(`console.${level}: ${parts.map(String).join(" ")}`);
}

// What was reported since the last call, removing it from the record. A test
// that expects a report calls this and asserts on the result.
export function takeReported(): string[] {
  return reported.splice(0);
}
