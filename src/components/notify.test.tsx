import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { Toaster } from "@/ui/sonner";
import { toast } from "@/ui/toast";
import { notify } from "./notify";

beforeAll(() => {
  // jsdom lacks what sonner asks of a browser.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  act(() => {
    toast.dismiss();
  });
  vi.useRealTimers();
});

const toasts = () => within(screen.getByRole("region")).queryAllByRole("listitem");
const DB = { kind: "database", name: "orders-db" };

test("a success says what was done, with a second line and one thing to do", async () => {
  const open = vi.fn();
  render(<Toaster />);
  act(() => {
    notify.success("Branch created", { description: "From main, as of now.", action: { label: "Open", onClick: open } });
  });
  await waitFor(() => expect(toasts()).toHaveLength(1));
  const [item] = toasts();
  expect(item).toHaveAttribute("data-type", "success");
  expect(item).toHaveTextContent("Branch created");
  expect(item).toHaveTextContent("From main, as of now.");
  // It goes by itself, so it has no button to send it away.
  expect(within(item!).queryByRole("button", { name: "Close toast" })).toBeNull();
  await userEvent.click(within(item!).getByRole("button", { name: "Open" }));
  expect(open).toHaveBeenCalledOnce();
});

test("what is said next of the same thing takes the place of what was said before", async () => {
  render(<Toaster />);
  act(() => {
    notify.started(DB, "Resizing orders-db…");
  });
  await waitFor(() => expect(toasts()).toHaveLength(1));
  expect(toasts()[0]).toHaveAttribute("data-type", "loading");
  act(() => {
    notify.finished(DB, "orders-db is now Medium");
  });
  await waitFor(() => expect(toasts()[0]).toHaveAttribute("data-type", "success"));
  expect(toasts()).toHaveLength(1);
  expect(toasts()[0]).toHaveTextContent("orders-db is now Medium");
  expect(toasts()[0]).not.toHaveTextContent("Resizing");
});

test("two things have a toast each, and one of the same name and another kind is another thing", async () => {
  render(<Toaster />);
  act(() => {
    notify.started(DB, "Resizing orders-db…");
    notify.started({ kind: "pipeline", name: "orders-db" }, "Copying tables…");
    notify.started({ kind: "database", name: "billing-db" }, "Provisioning billing-db…");
  });
  await waitFor(() => expect(toasts()).toHaveLength(3));
  act(() => {
    notify.dismiss(DB);
  });
  await waitFor(() => expect(toasts()).toHaveLength(2));
  expect(toasts().map((item) => item.textContent)).not.toContain("Resizing orders-db…");
});

test("a success goes by itself, and a failure stays until it is sent away", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  render(<Toaster />);
  act(() => {
    notify.success("Saved");
    notify.failed(DB, "orders-db was not resized", { description: "It is still Small." });
    notify.error("The key could not be copied");
  });
  await waitFor(() => expect(toasts()).toHaveLength(3));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(60_000);
  });
  await waitFor(() => expect(toasts()).toHaveLength(2));
  for (const item of toasts()) {
    expect(item).toHaveAttribute("data-type", "error");
    expect(within(item).getByRole("button", { name: "Close toast" })).toBeInTheDocument();
  }
  vi.useRealTimers();
  await userEvent.click(within(toasts()[0]!).getByRole("button", { name: "Close toast" }));
  await waitFor(() => expect(toasts()).toHaveLength(1));
});

test("a failure takes the place of the progress it ends", async () => {
  render(<Toaster />);
  act(() => {
    notify.started(DB, "Resizing orders-db…");
  });
  await waitFor(() => expect(toasts()).toHaveLength(1));
  act(() => {
    notify.failed(DB, "orders-db was not resized");
  });
  await waitFor(() => expect(toasts()[0]).toHaveAttribute("data-type", "error"));
  expect(toasts()).toHaveLength(1);
});
