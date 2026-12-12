import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, expect, test, vi } from "vitest";
import { toast } from "@/ui/toast";
import { TooltipProvider } from "@/ui/tooltip";
import { CodeBlock } from "./code-block";
import { CopyButton } from "./copy-button";
import { CopyField } from "./copy-field";
import { masked } from "./masked";
import { SeverityBadge } from "./severity-badge";
import { SnippetTabs } from "./snippet-tabs";
import { isStatusName, STATUSES } from "./status";
import { StatusBadge } from "./status-badge";

vi.mock("@/ui/toast", () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));
// jsdom has no layout: the tabs ask to watch their size.
beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.useRealTimers());

const withTooltips = (ui: React.ReactNode) => render(<TooltipProvider>{ui}</TooltipProvider>);
const badge = () => document.querySelector("[data-slot='status-badge']")!;
const mark = () => badge().querySelector("[data-mark]");

test("a status is its word, with the colour and the mark the list gives it", () => {
  const { rerender } = render(<StatusBadge status="running" />);
  expect(badge()).toHaveTextContent(/^Running$/);
  expect(badge()).toHaveAttribute("data-tone", "success");
  expect(mark()).toHaveAttribute("data-mark", "filled");
  // The mark repeats the word and is not read out.
  expect(mark()).toHaveAttribute("aria-hidden", "true");

  rerender(<StatusBadge status="suspended" />);
  expect(badge()).toHaveTextContent(/^Suspended$/);
  expect(badge()).toHaveAttribute("data-tone", "neutral");
  expect(mark()).toHaveAttribute("data-mark", "hollow");

  rerender(<StatusBadge status="provisioning" />);
  expect(mark()).toHaveAttribute("data-mark", "busy");
  expect(mark()).toHaveClass("motion-reduce:animate-none");

  rerender(<StatusBadge status="idle in transaction" />);
  expect(badge()).toHaveTextContent(/^Idle in transaction$/);
});

test("a status can have other words, and a state outside the list its own tone", () => {
  const { rerender } = render(<StatusBadge status="suspended">Suspended after 5 minutes</StatusBadge>);
  expect(badge()).toHaveTextContent(/^Suspended after 5 minutes$/);
  expect(mark()).toHaveAttribute("data-mark", "hollow");

  rerender(<StatusBadge tone="warning">Changed since install</StatusBadge>);
  expect(badge()).toHaveAttribute("data-tone", "warning");
  expect(mark()).toHaveAttribute("data-mark", "filled");
  rerender(
    <StatusBadge tone="info" mark="hollow">
      Not installed yet
    </StatusBadge>,
  );
  expect(mark()).toHaveAttribute("data-mark", "hollow");
});

test("text only is the word in its colour, without the mark", () => {
  render(<StatusBadge textOnly status="failed" />);
  expect(badge()).toHaveTextContent(/^Failed$/);
  expect(badge()).toHaveClass("text-destructive");
  expect(mark()).toBeNull();
});

test("the list knows its own words and no others", () => {
  expect(isStatusName("running")).toBe(true);
  expect(isStatusName("idle in transaction")).toBe(true);
  expect(isStatusName("Running")).toBe(false);
  expect(isStatusName("toString")).toBe(false);
  // Something on its way pulses; nothing at rest does.
  const busy = Object.entries(STATUSES)
    .filter(([, look]) => look.mark === "busy")
    .map(([name]) => name);
  expect(busy).toEqual(["starting", "provisioning", "scaling"]);
});

test("severity is a word with a shape that differs without colour", () => {
  const { rerender } = render(<SeverityBadge severity="critical" />);
  const shape = () => document.querySelector("[data-slot='severity-badge'] [aria-hidden]")!;
  expect(screen.getByText("Critical")).toBeVisible();
  expect(shape()).toHaveClass("bg-destructive");
  expect(shape()).not.toHaveClass("border-[1.5px]");
  rerender(<SeverityBadge severity="warning" />);
  expect(screen.getByText("Warning")).toBeVisible();
  expect(shape()).toHaveClass("border-[1.5px]", "border-warning");
  // Over, it is quieter, and still filled or hollow.
  rerender(<SeverityBadge muted severity="critical" />);
  expect(shape()).toHaveClass("bg-muted-foreground");
  rerender(<SeverityBadge muted severity="warning" />);
  expect(shape()).toHaveClass("border-[1.5px]", "border-muted-foreground");
});

test("the copy button copies, says so, and shows a tick for a moment", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  withTooltips(<CopyButton text="prj_01" label="Copy project ID" />);
  const button = screen.getByRole("button", { name: "Copy project ID" });
  expect(button).not.toHaveAttribute("data-copied");
  await user.click(button);
  expect(await navigator.clipboard.readText()).toBe("prj_01");
  expect(toast.success).toHaveBeenCalledWith("Copied", {});
  expect(button).toHaveAttribute("data-copied");
  // The name does not change while the tick is shown.
  expect(button).toHaveAccessibleName("Copy project ID");
  act(() => {
    vi.advanceTimersByTime(1300);
  });
  expect(button).not.toHaveAttribute("data-copied");
});

test("when the browser refuses, the copy button says so and shows no tick", async () => {
  const user = userEvent.setup();
  vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));
  withTooltips(<CopyButton text="prj_01" />);
  const button = screen.getByRole("button", { name: "Copy" });
  await user.click(button);
  expect(toast.error).toHaveBeenCalledWith("Could not copy", expect.anything());
  expect(toast.success).not.toHaveBeenCalled();
  expect(button).not.toHaveAttribute("data-copied");
});

test("a mask covers every occurrence of the secret and gives away nothing of its length", () => {
  expect(masked("a:pw@h?p=pw", "pw", false)).toBe("a:••••••••••••@h?p=••••••••••••");
  expect(masked("a:longer-secret@h", "longer-secret", false)).toBe("a:••••••••••••@h");
  expect(masked("a:pw@h", "pw", true)).toBe("a:pw@h");
  expect(masked("a:pw@h", undefined, false)).toBe("a:pw@h");
  // An empty secret is no secret: it does not put a mask between letters.
  expect(masked("abc", "", false)).toBe("abc");
});

const URI = "postgresql://app:s3cret@127.0.0.1/checkout";

test("a copy field covers its secret, shows it when asked, and always copies the whole value", async () => {
  const user = userEvent.setup();
  withTooltips(<CopyField label="Connection string" value={URI} secret="s3cret" />);
  const field = screen.getByRole("group", { name: "Connection string" });
  const value = field.querySelector("[data-slot='copy-field-value']")!;
  expect(value).toHaveTextContent("postgresql://app:••••••••••••@127.0.0.1/checkout");
  // Nothing of the secret is in the page: not in a tooltip either.
  expect(field.outerHTML).not.toContain("s3cret");

  await user.click(within(field).getByRole("button", { name: "Copy connection string" }));
  expect(await navigator.clipboard.readText()).toBe(URI);

  await user.click(within(field).getByRole("button", { name: "Show password" }));
  expect(value).toHaveTextContent(URI);
  expect(value).toHaveAttribute("title", URI);
  await user.click(within(field).getByRole("button", { name: "Hide password" }));
  expect(value).not.toHaveTextContent("s3cret");
  expect(value).not.toHaveAttribute("title");
});

test("a copy field without a secret has no button for one, and can name its secret", () => {
  const { unmount } = withTooltips(<CopyField label="Host" value="127.0.0.1" />);
  expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
    "Copy host",
  ]);
  expect(document.querySelector("[data-slot='copy-field-value']")).toHaveAttribute(
    "title",
    "127.0.0.1",
  );
  unmount();
  withTooltips(<CopyField label="Token" value="tok_abc" secret="tok_abc" secretName="token" />);
  expect(screen.getByRole("button", { name: "Show token" })).toBeInTheDocument();
});

test("a code block covers its secret and copies the code as it is", async () => {
  const user = userEvent.setup();
  withTooltips(<CodeBlock code={`connect("${URI}")`} secret="s3cret" copyLabel="Copy the example" />);
  const block = document.querySelector("[data-slot='code-block']")!;
  expect(block).toHaveTextContent('connect("postgresql://app:••••••••••••@127.0.0.1/checkout")');
  expect(block.outerHTML).not.toContain("s3cret");
  await user.click(screen.getByRole("button", { name: "Copy the example" }));
  expect(await navigator.clipboard.readText()).toBe(`connect("${URI}")`);
  await user.click(screen.getByRole("button", { name: "Show password" }));
  expect(block).toHaveTextContent(URI);
});

test("a code block has its language's colours, and none for plain text", () => {
  const { rerender } = withTooltips(<CodeBlock language="sql" code="select 1" />);
  const view = () => document.querySelector("[data-slot='code-view']")!;
  expect(view()).toHaveAttribute("data-language", "sql");
  expect(view().querySelector("span.text-primary")).toHaveTextContent("select");
  rerender(
    <TooltipProvider>
      <CodeBlock code="select 1" />
    </TooltipProvider>,
  );
  expect(view()).toHaveAttribute("data-language", "text");
  expect(view().querySelector("span")).toBeNull();
  expect(screen.queryByRole("button", { name: /password/ })).toBeNull();
});

const SNIPPETS = [
  { label: "psql", code: `psql "${URI}"` },
  { label: "Python", code: `connect("${URI}")`, language: "python" as const },
];

test("snippets are tabs, and a secret shown in one is shown in the next", async () => {
  const user = userEvent.setup();
  withTooltips(<SnippetTabs label="Connection examples" snippets={SNIPPETS} secret="s3cret" />);
  const tabs = screen.getByRole("tablist", { name: "Connection examples" });
  expect(within(tabs).getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["psql", "Python"]);
  expect(screen.getByRole("tab", { name: "psql" })).toHaveAttribute("aria-selected", "true");
  expect(screen.getByRole("tabpanel")).toHaveTextContent('psql "postgresql://app:••••••••••••@');

  await user.click(screen.getByRole("button", { name: "Show password" }));
  expect(screen.getByRole("tabpanel")).toHaveTextContent("s3cret");
  await user.click(screen.getByRole("tab", { name: "Python" }));
  expect(screen.getByRole("tabpanel")).toHaveTextContent(`connect("${URI}")`);
  // Each tab's copy button says which example it copies.
  await user.click(screen.getByRole("button", { name: "Copy the Python example" }));
  expect(await navigator.clipboard.readText()).toBe(`connect("${URI}")`);

  // Covered again in one, it is covered in the other.
  await user.click(screen.getByRole("button", { name: "Hide password" }));
  await user.click(screen.getByRole("tab", { name: "psql" }));
  expect(screen.getByRole("tabpanel")).not.toHaveTextContent("s3cret");
});

test("with no snippets there are no tabs", () => {
  const { container } = withTooltips(<SnippetTabs label="Examples" snippets={[]} />);
  expect(container).toBeEmptyDOMElement();
});
