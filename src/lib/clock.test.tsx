import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { now, setClock, useNow } from "./clock";

afterEach(() => {
  vi.useRealTimers();
});

test("the clock is the machine's until another is put in place, and is put back", () => {
  const before = Date.now();
  expect(now()).toBeGreaterThanOrEqual(before);
  const restore = setClock(() => 1_000);
  expect(now()).toBe(1_000);
  const inner = setClock(() => 2_000);
  expect(now()).toBe(2_000);
  inner();
  expect(now()).toBe(1_000);
  restore();
  expect(now()).toBeGreaterThanOrEqual(before);
});

test("a component that shows the time is shown it again as it passes, and stops when it goes", () => {
  vi.useFakeTimers();
  let time = 10_000;
  const restore = setClock(() => time);
  const { result, unmount } = renderHook(() => useNow(1_000));
  expect(result.current).toBe(10_000);
  time = 10_900;
  act(() => void vi.advanceTimersByTime(999));
  expect(result.current).toBe(10_000);
  act(() => void vi.advanceTimersByTime(1));
  expect(result.current).toBe(10_900);
  unmount();
  expect(vi.getTimerCount()).toBe(0);
  restore();
});
