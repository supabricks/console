import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChevronsUpDownIcon } from "lucide-react";
import { Button } from "./button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "./collapsible";

const meta: Meta<typeof Collapsible> = { title: "Primitives/Collapsible", component: Collapsible };
export default meta;
type Story = StoryObj<typeof Collapsible>;

function Example(props: React.ComponentProps<typeof Collapsible>) {
  return (
    <Collapsible className="grid w-80 gap-2" {...props}>
      <div className="flex items-center justify-between">
        <span className="font-medium">Advanced settings</span>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Show or hide the advanced settings">
            <ChevronsUpDownIcon />
          </Button>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="grid gap-2">
        <div className="rounded-md border px-3 py-2">Autosuspend after 5 minutes</div>
        <div className="rounded-md border px-3 py-2">Pooled connections</div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export const Closed: Story = { render: () => <Example /> };
export const Open: Story = { render: () => <Example defaultOpen /> };
export const Disabled: Story = { render: () => <Example disabled /> };
