import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { PageHeader } from "./page-header";
import { Section, SectionStack } from "./section";
import { Sparkline, Stat, StatStrip } from "./stat";

test("a page header is the page's one h1, with its description and actions", () => {
  render(
    <PageHeader
      title="Databases"
      description="PostgreSQL databases of this project."
      actions={<button>New database</button>}
    />,
  );
  expect(screen.getAllByRole("heading")).toHaveLength(1);
  expect(screen.getByRole("heading", { level: 1, name: "Databases" })).toBeInTheDocument();
  expect(screen.getByText("PostgreSQL databases of this project.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "New database" })).toBeInTheDocument();
  // Without facts, the actions sit on the title's baseline.
  expect(document.querySelector('[data-slot="page-header"]')).toHaveClass("items-end");
});

test("a page header lists its facts as terms and values, and leaves out an empty one", () => {
  render(
    <PageHeader
      title="checkout"
      status={<span>Running</span>}
      meta={[
        { label: "Engine", value: "PostgreSQL 17" },
        { label: "Idle suspend", value: "After 5 min" },
        { label: "Replica of", value: undefined },
        { label: "Replicas", value: 0 },
      ]}
    />,
  );
  const terms = screen.getAllByRole("term").map((term) => term.textContent);
  expect(terms).toEqual(["Engine", "Idle suspend", "Replicas"]);
  const definitions = screen.getAllByRole("definition").map((item) => item.textContent);
  expect(definitions).toEqual(["PostgreSQL 17", "After 5 min", "0"]);
  expect(screen.getByText("Running")).toBeInTheDocument();
  // With facts, the actions go to the top beside the title.
  expect(document.querySelector('[data-slot="page-header"]')).toHaveClass("items-start");
});

test("an identifier follows the title after a slash, in the monospace face", () => {
  render(<PageHeader title="checkout" identifier="preview-eu" />);
  const heading = screen.getByRole("heading", { level: 1 });
  expect(heading).toHaveTextContent("checkout / preview-eu");
  // A long heading is cut, so the whole of it is also its tooltip.
  expect(heading).toHaveAttribute("title", "checkout / preview-eu");
  expect(within(heading).getByText("preview-eu")).toHaveClass("font-mono");
  expect(heading).not.toHaveClass("font-mono");
});

test("an identifier alone is the heading", () => {
  render(<PageHeader identifier="nightly_orders_rollup" />);
  const heading = screen.getByRole("heading", { level: 1, name: "nightly_orders_rollup" });
  expect(heading).toHaveClass("font-mono");
  expect(heading).not.toHaveTextContent("/");
});

test("a section is a region named by its title", () => {
  render(
    <Section
      title="Backups"
      description="A copy of every branch."
      actions={<button>Back up now</button>}
    >
      <p>The last backup finished today.</p>
    </Section>,
  );
  const region = screen.getByRole("region", { name: "Backups" });
  expect(within(region).getByRole("heading", { level: 2, name: "Backups" })).toBeInTheDocument();
  expect(within(region).getByText("A copy of every branch.")).toBeInTheDocument();
  expect(within(region).getByRole("button", { name: "Back up now" })).toBeInTheDocument();
  const box = within(region).getByText("The last backup finished today.").parentElement;
  expect(box).toHaveClass("rounded-lg", "border", "p-4");
});

test("two sections have their own names", () => {
  render(
    <>
      <Section title="General">one</Section>
      <Section title="Compute">two</Section>
    </>,
  );
  expect(screen.getByRole("region", { name: "General" })).toHaveTextContent("one");
  expect(screen.getByRole("region", { name: "Compute" })).toHaveTextContent("two");
});

test("a flush section has no padding, for a table that fills it", () => {
  render(
    <Section title="Branches" flush>
      <table />
    </Section>,
  );
  const box = document.querySelector('[data-slot="section-content"]');
  expect(box).toHaveClass("overflow-hidden");
  expect(box).not.toHaveClass("p-4");
});

test("a stat strip is a list of labels and values", () => {
  render(
    <StatStrip>
      <Stat label="Databases" value="4" sub="2 running" />
      <Stat label="Storage" value="18.4 GB" spark={[1, 2, 3]} />
    </StatStrip>,
  );
  expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
    "Databases",
    "Storage",
  ]);
  const [databases, storage] = screen.getAllByRole("definition");
  expect(databases).toHaveTextContent("4");
  expect(databases).toHaveTextContent("2 running");
  expect(storage).toHaveTextContent("18.4 GB");
  // The sparkline is decoration.
  expect(storage!.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
});

test("a stat with a link makes its value the link, and the whole stat its target", () => {
  render(
    <StatStrip>
      <Stat label="Open alerts" value="3" href="#/alerts" />
      <Stat label="Databases" value="4" />
    </StatStrip>,
  );
  const link = screen.getByRole("link", { name: "3" });
  expect(link).toHaveAttribute("href", "#/alerts");
  expect(link).toHaveClass("after:absolute", "after:inset-0");
  expect(link.closest('[data-slot="stat"]')).toHaveClass("relative");
  expect(screen.getAllByRole("link")).toHaveLength(1);
});

test("a strip takes three or four columns", () => {
  const { rerender } = render(<StatStrip>x</StatStrip>);
  // By the width of the strip, not of the window.
  const strip = () => document.querySelector('[data-slot="stat-strip"]');
  expect(strip()).toHaveClass("@container");
  expect(strip()!.querySelector("dl")).toHaveClass("grid-cols-2", "@3xl:grid-cols-4");
  rerender(<StatStrip columns={3}>x</StatStrip>);
  expect(strip()!.querySelector("dl")).toHaveClass("grid-cols-2", "@2xl:grid-cols-3");
});

test("a sparkline draws its points across the box, and nothing for fewer than two", () => {
  const { container, rerender } = render(<Sparkline data={[0, 10, 5]} color="var(--olap)" />);
  const line = container.querySelector("polyline");
  expect(line).toHaveAttribute("points", "0,26 50,4 100,15");
  expect(line).toHaveAttribute("stroke", "var(--olap)");
  rerender(<Sparkline data={[7]} />);
  expect(container).toBeEmptyDOMElement();
  rerender(<Sparkline data={[]} />);
  expect(container).toBeEmptyDOMElement();
  // A flat line, and values that are not numbers, do not break it.
  rerender(<Sparkline data={[5, Number.NaN, 5]} />);
  expect(container.querySelector("polyline")).toHaveAttribute("points", "0,26 100,26");
});

test("a stack of sections has one column that is never wider than the page", () => {
  render(
    <SectionStack>
      <Section title="General">one</Section>
      <Section title="Compute">two</Section>
    </SectionStack>,
  );
  const stack = document.querySelector('[data-slot="section-stack"]');
  expect(stack).toHaveClass("grid-cols-[minmax(0,1fr)]", "gap-7", "min-w-0");
  expect(stack!.children).toHaveLength(2);
  // A section may be narrower than its content, so a wide table scrolls
  // inside it.
  expect(screen.getByRole("region", { name: "General" })).toHaveClass("min-w-0");
});
