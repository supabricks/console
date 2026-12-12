import type { Meta, StoryObj } from "@storybook/react-vite";
import { DatabaseIcon, GitBranchIcon, ShieldIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./tabs";

const meta: Meta<typeof Tabs> = { title: "Primitives/Tabs", component: Tabs };
export default meta;
type Story = StoryObj<typeof Tabs>;

const PANELS = [
  ["tables", "Tables", "Twelve tables in the schema public."],
  ["branches", "Branches", "Three branches. main is the default."],
  ["roles", "Roles", "Four roles can sign in."],
] as const;

function Example(props: React.ComponentProps<typeof Tabs> & { variant?: "default" | "line" }) {
  const { variant, ...tabs } = props;
  return (
    <Tabs defaultValue="tables" {...tabs}>
      <TabsList aria-label="Database" variant={variant}>
        {PANELS.map(([value, label]) => (
          <TabsTrigger key={value} value={value} disabled={value === "roles" && variant === "line"}>
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {PANELS.map(([value, , text]) => (
        <TabsContent key={value} value={value} className="p-2">
          {text}
        </TabsContent>
      ))}
    </Tabs>
  );
}

export const Default: Story = { render: () => <Example /> };

// The last tab is disabled.
export const Line: Story = { render: () => <Example variant="line" /> };

export const Vertical: Story = {
  render: () => (
    <div className="grid gap-8">
      <Example orientation="vertical" className="flex-row" />
      <Example orientation="vertical" variant="line" className="flex-row" />
    </div>
  ),
};

export const WithIcons: Story = {
  render: () => (
    <Tabs defaultValue="branches">
      <TabsList aria-label="Database">
        <TabsTrigger value="tables">
          <DatabaseIcon />
          Tables
        </TabsTrigger>
        <TabsTrigger value="branches">
          <GitBranchIcon />
          Branches
        </TabsTrigger>
        <TabsTrigger value="roles">
          <ShieldIcon />
          Roles
        </TabsTrigger>
      </TabsList>
      <TabsContent value="tables" className="p-2">
        Twelve tables.
      </TabsContent>
      <TabsContent value="branches" className="p-2">
        Three branches.
      </TabsContent>
      <TabsContent value="roles" className="p-2">
        Four roles.
      </TabsContent>
    </Tabs>
  ),
};
