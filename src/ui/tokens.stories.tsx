import type { Meta, StoryObj } from "@storybook/react-vite";

// The tokens of src/ui/index.css, as the catalogue's first entries. A change
// to a colour or a font shows up in these screenshots.
const meta: Meta = { title: "Foundations/Tokens" };
export default meta;

const GROUPS: Record<string, string[]> = {
  "Surfaces and text": [
    "background",
    "foreground",
    "card",
    "card-foreground",
    "popover",
    "popover-foreground",
    "muted",
    "muted-foreground",
    "secondary",
    "secondary-foreground",
    "accent",
    "accent-foreground",
    "border",
    "input",
    "ring",
  ],
  "Brand, engines and state": [
    "primary",
    "primary-foreground",
    "oltp",
    "olap",
    "success",
    "warning",
    "info",
    "destructive",
  ],
  "Chart series": ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"],
  Sidebar: [
    "sidebar",
    "sidebar-foreground",
    "sidebar-primary",
    "sidebar-primary-foreground",
    "sidebar-accent",
    "sidebar-accent-foreground",
    "sidebar-border",
    "sidebar-ring",
  ],
};

export const Colours: StoryObj = {
  render: () => (
    <div className="grid gap-8">
      {Object.entries(GROUPS).map(([group, tokens]) => (
        <section key={group}>
          <h2 className="mb-2.5 text-[15px] font-semibold">{group}</h2>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
            {tokens.map((token) => (
              <li key={token} className="rounded-lg border bg-card p-2">
                <div
                  className="h-12 rounded-md border"
                  style={{ backgroundColor: `var(--${token})` }}
                />
                <code className="mt-2 block font-mono text-[12.5px]">
                  --{token}
                </code>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  ),
};

const SIZES: [string, string][] = [
  ["Page title", "text-[1.6rem] leading-tight font-semibold tracking-tight"],
  ["Stat figure", "tabular text-[1.55rem] leading-none font-semibold"],
  ["Section title", "text-[15px] font-semibold"],
  ["Body, table cells, buttons", "text-sm"],
  ["Secondary text and labels", "text-[13px] text-muted-foreground"],
  ["Identifier", "font-mono text-[12.5px]"],
  ["Code", "font-mono text-[13px]"],
  ["Caption", "text-xs text-muted-foreground"],
  ["Tag", "text-[11px] font-medium"],
];

export const Typography: StoryObj = {
  render: () => (
    <dl className="grid grid-cols-[14rem_1fr] items-baseline gap-x-6 gap-y-4">
      {SIZES.map(([role, classes]) => (
        <div key={role} className="contents">
          <dt className="text-[13px] text-muted-foreground">{role}</dt>
          <dd className={classes}>
            Branch main of prj_0O1lI holds 1,204,318 rows
          </dd>
        </div>
      ))}
    </dl>
  ),
};

export const Radius: StoryObj = {
  render: () => (
    <ul className="flex flex-wrap gap-4">
      {["sm", "md", "lg", "xl", "2xl"].map((size) => (
        <li key={size} className="grid justify-items-center gap-2">
          <div
            className="size-20 border bg-muted"
            style={{ borderRadius: `var(--radius-${size})` }}
          />
          <code className="font-mono text-[12.5px]">{size}</code>
        </li>
      ))}
    </ul>
  ),
};
