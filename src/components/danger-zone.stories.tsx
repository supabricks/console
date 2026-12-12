import type { Meta, StoryObj } from "@storybook/react-vite";
import { Trash2Icon } from "lucide-react";
import { DangerAction, DangerZone } from "./danger-zone";

const meta: Meta<typeof DangerZone> = { title: "Patterns/DangerZone", component: DangerZone };
export default meta;
type Story = StoryObj<typeof DangerZone>;

export const OneAction: Story = {
  render: () => (
    <DangerZone>
      <DangerAction
        title="Delete this database"
        description="Removes checkout and all 3 of its branches. This cannot be undone."
        action="Delete database"
        icon={<Trash2Icon />}
        onAction={() => {}}
      />
    </DangerZone>
  ),
};

// An action that disturbs without removing comes first and is not red.
export const SeveralActions: Story = {
  render: () => (
    <DangerZone>
      <DangerAction
        tone="caution"
        title="Full resync"
        description="Discard captured history and copy every table again. Readers keep the current version until the new copy is published."
        action="Review resync"
        onAction={() => {}}
      />
      <DangerAction
        title="Delete this pipeline"
        description="Its analytical tables stop updating. They are kept until you delete them."
        action="Delete pipeline"
        onAction={() => {}}
      />
    </DangerZone>
  ),
};

// An action that cannot be taken says why.
export const Disabled: Story = {
  render: () => (
    <DangerZone>
      <DangerAction
        title="Delete this branch"
        description="main is the default branch. Make another branch the default before deleting this one."
        action="Delete branch"
        onAction={() => {}}
        disabled
      />
    </DangerZone>
  ),
};

// Without room beside it, the button goes under the text.
export const Narrow: Story = {
  render: () => (
    <div className="max-w-sm">
      <DangerZone>
        <DangerAction
          title="Delete this project"
          description="Removes its databases and every branch, its analytical tables, notebooks, jobs and secrets. finance-ops reads a dataset this project publishes and would lose it."
          action="Delete project"
          onAction={() => {}}
        />
      </DangerZone>
    </div>
  ),
};
