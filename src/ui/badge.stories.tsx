import type { Meta, StoryObj } from "@storybook/react-vite";
import { CircleCheckIcon, XIcon } from "lucide-react";
import { Badge } from "./badge";

const meta: Meta<typeof Badge> = { title: "Primitives/Badge", component: Badge };
export default meta;
type Story = StoryObj<typeof Badge>;

const VARIANTS = ["default", "secondary", "destructive", "outline", "ghost", "link"] as const;

export const Variants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      {VARIANTS.map((variant) => (
        <Badge key={variant} variant={variant}>
          {variant}
        </Badge>
      ))}
    </div>
  ),
};

export const WithIcon: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="secondary">
        <CircleCheckIcon data-icon="inline-start" />
        Healthy
      </Badge>
      <Badge variant="outline">
        region: eu-central
        <XIcon data-icon="inline-end" />
      </Badge>
    </div>
  ),
};

// A badge that is a link keeps the link's role.
export const AsLink: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      {VARIANTS.map((variant) => (
        <Badge key={variant} variant={variant} asChild>
          <a href="#branch">main</a>
        </Badge>
      ))}
    </div>
  ),
};

// A badge does not wrap or shrink: its container decides what happens.
export const LongText: Story = {
  render: () => (
    <div className="w-40 overflow-hidden border border-dashed border-border p-2">
      <Badge variant="secondary">analytics-warehouse-production-eu-central</Badge>
    </div>
  ),
};
