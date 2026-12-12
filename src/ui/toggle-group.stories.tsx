import type { Meta, StoryObj } from "@storybook/react-vite";
import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon } from "lucide-react";
import { ToggleGroup, ToggleGroupItem } from "./toggle-group";

const meta: Meta<typeof ToggleGroup> = { title: "Primitives/ToggleGroup", component: ToggleGroup };
export default meta;
type Story = StoryObj<typeof ToggleGroup>;

const RANGES = ["1h", "24h", "7d", "30d"];

export const OneChoice: Story = {
  render: () => (
    <div className="grid gap-4">
      {(["default", "outline"] as const).map((variant) => (
        <ToggleGroup key={variant} type="single" defaultValue="24h" variant={variant} aria-label="Time range">
          {RANGES.map((range) => (
            <ToggleGroupItem key={range} value={range}>
              {range}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ))}
    </div>
  ),
};

// With spacing 0 the items share their borders.
export const Joined: Story = {
  render: () => (
    <div className="grid gap-4">
      {(["sm", "default", "lg"] as const).map((size) => (
        <ToggleGroup
          key={size}
          type="single"
          defaultValue="7d"
          variant="outline"
          size={size}
          spacing={0}
          aria-label="Time range"
        >
          {RANGES.map((range) => (
            <ToggleGroupItem key={range} value={range}>
              {range}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ))}
    </div>
  ),
};

export const SeveralChoices: Story = {
  render: () => (
    <ToggleGroup type="multiple" defaultValue={["select", "insert"]} variant="outline" aria-label="Privileges">
      {["select", "insert", "update", "delete"].map((privilege) => (
        <ToggleGroupItem key={privilege} value={privilege} disabled={privilege === "delete"}>
          {privilege}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  ),
};

export const Vertical: Story = {
  render: () => (
    <ToggleGroup
      type="single"
      defaultValue="left"
      variant="outline"
      orientation="vertical"
      spacing={0}
      aria-label="Alignment"
    >
      <ToggleGroupItem value="left" aria-label="Left">
        <AlignLeftIcon />
      </ToggleGroupItem>
      <ToggleGroupItem value="center" aria-label="Centre">
        <AlignCenterIcon />
      </ToggleGroupItem>
      <ToggleGroupItem value="right" aria-label="Right">
        <AlignRightIcon />
      </ToggleGroupItem>
    </ToggleGroup>
  ),
};
