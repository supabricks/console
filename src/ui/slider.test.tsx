import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, test, vi } from "vitest";
import { Slider } from "./slider";

// jsdom lacks what Radix Slider asks of a browser.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});

test("the thumb is the slider and carries the name and the range", () => {
  render(<Slider aria-label="Restore point" defaultValue={[40]} min={0} max={200} />);
  const thumb = screen.getByRole("slider", { name: "Restore point" });
  expect(thumb).toHaveAttribute("aria-valuenow", "40");
  expect(thumb).toHaveAttribute("aria-valuemin", "0");
  expect(thumb).toHaveAttribute("aria-valuemax", "200");
});

test("the name is on the thumb only, not on the track around it", () => {
  render(<Slider aria-label="Restore point" defaultValue={[40]} />);
  expect(screen.getAllByLabelText("Restore point")).toHaveLength(1);
});

test("the arrow keys, Home and End move the value", async () => {
  const onValueChange = vi.fn();
  render(<Slider aria-label="Restore point" defaultValue={[40]} step={5} onValueChange={onValueChange} />);
  await userEvent.tab();
  const thumb = screen.getByRole("slider");
  expect(thumb).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  expect(thumb).toHaveAttribute("aria-valuenow", "45");
  await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
  expect(thumb).toHaveAttribute("aria-valuenow", "35");
  await userEvent.keyboard("{End}");
  expect(thumb).toHaveAttribute("aria-valuenow", "100");
  await userEvent.keyboard("{Home}");
  expect(thumb).toHaveAttribute("aria-valuenow", "0");
  expect(onValueChange).toHaveBeenLastCalledWith([0]);
});

test("a range has one named thumb for each value", () => {
  render(<Slider thumbLabels={["Smallest size", "Largest size"]} defaultValue={[25, 75]} />);
  expect(screen.getByRole("slider", { name: "Smallest size" })).toHaveAttribute("aria-valuenow", "25");
  expect(screen.getByRole("slider", { name: "Largest size" })).toHaveAttribute("aria-valuenow", "75");
});

test("a range without names falls back to Minimum and Maximum", () => {
  render(<Slider defaultValue={[25, 75]} />);
  expect(screen.getByRole("slider", { name: "Minimum" })).toBeInTheDocument();
  expect(screen.getByRole("slider", { name: "Maximum" })).toBeInTheDocument();
});

test("a disabled slider does not move", async () => {
  render(<Slider aria-label="Restore point" defaultValue={[40]} disabled />);
  await userEvent.tab();
  await userEvent.keyboard("{ArrowRight}");
  expect(screen.getByRole("slider")).toHaveAttribute("aria-valuenow", "40");
});
