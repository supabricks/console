import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

function Example(props: React.ComponentProps<typeof Tabs>) {
  return (
    <Tabs defaultValue="tables" {...props}>
      <TabsList aria-label="Database">
        <TabsTrigger value="tables">Tables</TabsTrigger>
        <TabsTrigger value="branches">Branches</TabsTrigger>
        <TabsTrigger value="roles" disabled>
          Roles
        </TabsTrigger>
        <TabsTrigger value="settings">Settings</TabsTrigger>
      </TabsList>
      <TabsContent value="tables">Twelve tables.</TabsContent>
      <TabsContent value="branches">Three branches.</TabsContent>
      <TabsContent value="roles">Four roles.</TabsContent>
      <TabsContent value="settings">Settings.</TabsContent>
    </Tabs>
  );
}

test("is a named tab list whose selected tab controls the panel that is shown", () => {
  render(<Example />);
  expect(screen.getByRole("tablist", { name: "Database" })).toBeInTheDocument();
  expect(screen.getByRole("tab", { name: "Tables" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tab", { name: "Branches" })).toHaveAttribute("aria-selected", "false");
  const panel = screen.getByRole("tabpanel", { name: "Tables" });
  expect(panel).toHaveTextContent("Twelve tables.");
  expect(screen.queryByText("Three branches.")).toBeNull();
});

test("a click selects a tab and reports its value", async () => {
  const onValueChange = vi.fn();
  render(<Example onValueChange={onValueChange} />);
  await userEvent.click(screen.getByRole("tab", { name: "Branches" }));
  expect(onValueChange).toHaveBeenCalledWith("branches");
  expect(screen.getByRole("tabpanel", { name: "Branches" })).toHaveTextContent("Three branches.");
});

test("the list is one Tab stop; arrows move between tabs past a disabled one, Home and End jump", async () => {
  render(<Example />);
  await userEvent.tab();
  expect(screen.getByRole("tab", { name: "Tables" })).toHaveFocus();
  await userEvent.keyboard("{ArrowRight}");
  expect(screen.getByRole("tab", { name: "Branches" })).toHaveFocus();
  expect(screen.getByRole("tab", { name: "Branches" })).toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowRight}");
  expect(screen.getByRole("tab", { name: "Settings" })).toHaveFocus();
  await userEvent.keyboard("{Home}");
  expect(screen.getByRole("tab", { name: "Tables" })).toHaveFocus();
  await userEvent.keyboard("{End}");
  expect(screen.getByRole("tab", { name: "Settings" })).toHaveFocus();
  // The next Tab leaves the list for the panel.
  await userEvent.tab();
  expect(screen.getByRole("tabpanel")).toHaveFocus();
});

test("a disabled tab cannot be selected", async () => {
  const onValueChange = vi.fn();
  render(<Example onValueChange={onValueChange} />);
  await userEvent.click(screen.getByRole("tab", { name: "Roles" }));
  expect(onValueChange).not.toHaveBeenCalled();
  expect(screen.getByRole("tab", { name: "Roles" })).toBeDisabled();
});

test("a vertical list says so and moves with the up and down arrows", async () => {
  render(<Example orientation="vertical" />);
  expect(screen.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical");
  await userEvent.tab();
  await userEvent.keyboard("{ArrowDown}");
  expect(screen.getByRole("tab", { name: "Branches" })).toHaveFocus();
});

test("the list records its variant for its styles", () => {
  render(
    <Tabs defaultValue="a">
      <TabsList variant="line" aria-label="Views">
        <TabsTrigger value="a">A</TabsTrigger>
      </TabsList>
    </Tabs>,
  );
  expect(screen.getByRole("tablist")).toHaveAttribute("data-variant", "line");
});
