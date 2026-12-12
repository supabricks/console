import type { Meta, StoryObj } from "@storybook/react-vite";
import { ArrowRightIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "./button";

const meta: Meta<typeof Button> = {
  title: "Primitives/Button",
  component: Button,
  args: { children: "Create branch" },
};
export default meta;
type Story = StoryObj<typeof Button>;

const VARIANTS = ["default", "outline", "secondary", "ghost", "destructive", "link"] as const;
const SIZES = ["xs", "sm", "default", "lg"] as const;

function Row({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-3">{children}</div>;
}

export const Variants: Story = {
  render: (args) => (
    <Row>
      {VARIANTS.map((variant) => (
        <Button {...args} key={variant} variant={variant}>
          {variant === "destructive" ? "Delete branch" : args.children}
        </Button>
      ))}
    </Row>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      <Row>
        {SIZES.map((size) => (
          <Button {...args} key={size} size={size} />
        ))}
      </Row>
      <Row>
        {(["icon-xs", "icon-sm", "icon", "icon-lg"] as const).map((size) => (
          <Button {...args} key={size} size={size} variant="outline" aria-label="Add a row">
            <PlusIcon />
          </Button>
        ))}
      </Row>
    </div>
  ),
};

export const WithIcon: Story = {
  render: (args) => (
    <Row>
      <Button {...args}>
        <PlusIcon data-icon="inline-start" />
        New database
      </Button>
      <Button {...args} variant="outline">
        Continue
        <ArrowRightIcon data-icon="inline-end" />
      </Button>
      <Button {...args} variant="destructive">
        <Trash2Icon data-icon="inline-start" />
        Delete
      </Button>
    </Row>
  ),
};

export const Disabled: Story = {
  render: (args) => (
    <Row>
      {VARIANTS.map((variant) => (
        <Button {...args} key={variant} variant={variant} disabled />
      ))}
    </Row>
  ),
};

export const Invalid: Story = {
  args: { variant: "outline", "aria-invalid": true, children: "Choose a branch" },
};

// A link that looks like a button keeps the link's role.
export const AsLink: Story = {
  render: (args) => (
    <Button {...args} asChild variant="outline">
      <a href="#docs">Read the guide</a>
    </Button>
  ),
};

export const LongLabel: Story = {
  render: (args) => (
    <div className="w-48 border border-dashed border-border p-2">
      <Button {...args} variant="outline" className="max-w-full">
        <span className="truncate">Restore to 14 November 2026 at 09:41:07 UTC</span>
      </Button>
    </div>
  ),
};
