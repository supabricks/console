import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { TooltipProvider } from "@/ui/tooltip";
import { CodeBlock } from "./code-block";
import { CopyButton } from "./copy-button";
import { CopyField } from "./copy-field";
import { SnippetTabs } from "./snippet-tabs";

const meta: Meta = {
  title: "Patterns/Copy",
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="grid max-w-xl gap-5">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj;

// Made up for the stories: it opens nothing.
const PASSWORD = "npg_example_T4kq9WzLm2Xc";
const URI = `postgresql://app_owner:${PASSWORD}@127.0.0.1:5432/checkout?options=branch%3Dmain`;

export const Button: Story = {
  render: () => (
    <div className="flex items-center gap-2 text-[0.8125rem]">
      <code>prj_01HZX3M9Q4</code>
      <CopyButton text="prj_01HZX3M9Q4" label="Copy project ID" />
    </div>
  ),
};

// A value on one line. One too long for its place is cut short; the copy
// is the whole.
export const Field: Story = {
  render: () => (
    <>
      <CopyField label="Host" value="127.0.0.1" />
      <CopyField
        label="Catalog address"
        value="http://127.0.0.1:8080/api/2.1/unity-catalog/catalogs/lake/schemas/checkout/tables/orders_by_region_and_week"
      />
      <CopyField plain label="Display name" value="Checkout, production" />
    </>
  ),
};

// The secret part is covered until it is shown.
export const FieldWithASecret: Story = {
  render: () => <CopyField label="Connection string" value={URI} secret={PASSWORD} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("group", { name: "Connection string" })).not.toHaveTextContent(
      PASSWORD,
    );
    await expect(canvas.getByRole("button", { name: "Show password" })).toBeVisible();
  },
};

export const FieldSecretShown: Story = {
  render: () => <CopyField label="Connection string" value={URI} secret={PASSWORD} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Show password" }));
    await expect(canvas.getByRole("group", { name: "Connection string" })).toHaveTextContent(
      PASSWORD,
    );
    await expect(canvas.getByRole("button", { name: "Hide password" })).toBeVisible();
  },
};

// Code to copy. Long lines wrap.
export const Block: Story = {
  render: () => (
    <>
      <CodeBlock code={`psql "${URI.replace(PASSWORD, "$PGPASSWORD")}"`} copyLabel="Copy the command" />
      <CodeBlock
        language="sql"
        code={"SELECT region, sum(total) AS revenue\nFROM public.orders\nWHERE placed_at >= now() - interval '7 days'\nGROUP BY region;"}
      />
    </>
  ),
};

export const BlockWithASecret: Story = {
  render: () => (
    <CodeBlock
      language="python"
      secret={PASSWORD}
      code={`import psycopg\n\nwith psycopg.connect("${URI}") as conn:\n    print(conn.execute("SELECT now()").fetchall())`}
    />
  ),
};

const SNIPPETS = [
  {
    label: "psql",
    code: `psql "${URI}"`,
  },
  {
    label: "Python",
    language: "python" as const,
    code: `import psycopg\n\nwith psycopg.connect("${URI}") as conn:\n    print(conn.execute("SELECT now()").fetchall())`,
  },
  {
    label: "Node.js",
    code: `import pg from "pg";\n\nconst client = new pg.Client({ connectionString: "${URI}" });\nawait client.connect();\nconsole.log((await client.query("SELECT now()")).rows);\nawait client.end();`,
  },
  {
    label: "Go",
    code: `conn, err := pgx.Connect(context.Background(), "${URI}")\nif err != nil { panic(err) }\ndefer conn.Close(context.Background())`,
  },
];

// The same thing for several tools, one to a tab.
export const Snippets: Story = {
  render: () => <SnippetTabs label="Connection examples" snippets={SNIPPETS} secret={PASSWORD} />,
};

// The secret shown in one tab is shown in the next.
export const SnippetsShareTheirSecret: Story = {
  render: () => <SnippetTabs label="Connection examples" snippets={SNIPPETS} secret={PASSWORD} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("tabpanel")).not.toHaveTextContent(PASSWORD);
    await userEvent.click(canvas.getByRole("button", { name: "Show password" }));
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent(PASSWORD);
    await userEvent.click(canvas.getByRole("tab", { name: "Python" }));
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent("import psycopg");
    await expect(canvas.getByRole("tabpanel")).toHaveTextContent(PASSWORD);
    await expect(canvas.getByRole("button", { name: "Hide password" })).toBeVisible();
  },
};
