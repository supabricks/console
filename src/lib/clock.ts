import { useEffect, useState } from "react";

// The one clock. Everything that says "5 minutes ago", or asks whether
// something has expired, reads the time here, so a page cannot show two
// different ideas of now, and a story or a test can set it.

let source: () => number = () => Date.now();

// The time now, in milliseconds since the epoch.
export function now(): number {
  return source();
}

// Puts another clock in place, for a story, a test, or a page on fixtures
// whose data is of one moment. Returns how to put the old one back.
export function setClock(next: () => number): () => void {
  const before = source;
  source = next;
  return () => {
    source = before;
  };
}

// The time now, read again as it passes: a component that shows a relative
// time uses this, and what it shows does not go stale on screen.
export function useNow(everyMs = 30_000): number {
  const [time, setTime] = useState(now);
  useEffect(() => {
    const timer = setInterval(() => setTime(now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return time;
}
