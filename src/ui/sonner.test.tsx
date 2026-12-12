import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, expect, test, vi } from "vitest";
import { themeStore } from "@/lib/theme";
import { Toaster } from "./sonner";
import { toast } from "./toast";

beforeAll(() => {
  // jsdom lacks what sonner asks of a browser.
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

afterEach(() => {
  act(() => {
    toast.dismiss();
    themeStore.setChoice("light");
  });
});

const toasts = () => within(screen.getByRole("region")).queryAllByRole("listitem");

test("a toast appears in a labelled region that is announced politely", async () => {
  render(<Toaster />);
  act(() => {
    toast("Branch created");
  });
  const region = await screen.findByRole("region");
  expect(region).toHaveAccessibleName(/Notifications/);
  expect(region).toHaveAttribute("aria-live", "polite");
  await waitFor(() => expect(toasts()).toHaveLength(1));
  expect(toasts()[0]).toHaveTextContent("Branch created");
});

test("a toast can carry a description and an action", async () => {
  const undo = vi.fn();
  render(<Toaster />);
  act(() => {
    toast.error("The restore failed", {
      description: "The branch is unchanged.",
      action: { label: "Try again", onClick: undo },
    });
  });
  const [item] = await waitFor(() => {
    expect(toasts()).toHaveLength(1);
    return toasts();
  });
  expect(item).toHaveTextContent("The restore failed");
  expect(item).toHaveTextContent("The branch is unchanged.");
  expect(item).toHaveAttribute("data-type", "error");
  await userEvent.click(within(item!).getByRole("button", { name: "Try again" }));
  expect(undo).toHaveBeenCalledOnce();
});

test("each kind of toast has its icon", async () => {
  render(<Toaster />);
  act(() => {
    toast.success("Saved");
    toast.warning("Storage is at 92 percent");
  });
  await waitFor(() => expect(toasts()).toHaveLength(2));
  for (const item of toasts()) expect(item.querySelector("[data-icon] svg")).not.toBeNull();
});

test("the toasts follow the console's theme", async () => {
  render(<Toaster />);
  act(() => {
    toast("Branch created");
  });
  const list = () => screen.getByRole("region").querySelector("[data-sonner-toaster]");
  await waitFor(() => expect(list()).toHaveAttribute("data-sonner-theme", "light"));
  act(() => {
    themeStore.setChoice("dark");
  });
  await waitFor(() => expect(list()).toHaveAttribute("data-sonner-theme", "dark"));
});

test("the toasts take their colours and their font from the console", async () => {
  render(<Toaster />);
  act(() => {
    toast("Branch created");
  });
  const list = await waitFor(() => {
    const element = screen.getByRole("region").querySelector<HTMLElement>("[data-sonner-toaster]");
    expect(element).not.toBeNull();
    return element!;
  });
  expect(list.style.getPropertyValue("--normal-bg")).toBe("var(--popover)");
  expect(list.style.getPropertyValue("--normal-border")).toBe("var(--border)");
  expect(list.style.fontFamily).toBe("inherit");
});
