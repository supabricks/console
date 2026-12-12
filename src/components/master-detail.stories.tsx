import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@/ui/button";
import { MasterDetail, type MasterDetailItem } from "./master-detail";
import { Section } from "./section";

const meta: Meta<typeof MasterDetail> = { title: "Patterns/MasterDetail", component: MasterDetail };
export default meta;
type Story = StoryObj<typeof MasterDetail>;

const GROUPS: readonly MasterDetailItem[] = [
  { id: "analysts", label: <span className="font-mono">analysts</span>, meta: 12 },
  { id: "data-science", label: <span className="font-mono">data-science</span>, meta: 4 },
  { id: "finance", label: <span className="font-mono">finance</span>, meta: 0 },
  {
    id: "long",
    label: <span className="font-mono">platform-reliability-engineering-on-call</span>,
    meta: 128,
  },
];

function Detail({ id }: { id: string }) {
  return (
    <>
      <Section
        title={`Members of ${id}`}
        description="Changes take effect on their next request."
        actions={<Button variant="outline">Add</Button>}
      >
        <p className="text-sm">The people in this group.</p>
      </Section>
      <Section title="What this group grants">
        <p className="text-sm">Everything a member receives by being in this group.</p>
      </Section>
    </>
  );
}

// The choice is the caller's state: the rows are buttons.
function Chosen({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return (
    <MasterDetail items={GROUPS} value={value} onValueChange={setValue} label="Groups">
      <Detail id={value} />
    </MasterDetail>
  );
}

export const Default: Story = { render: () => <Chosen initial="analysts" /> };

// The choice is part of the address: the rows are links.
export const AsLinks: Story = {
  render: () => (
    <MasterDetail
      items={GROUPS}
      value="data-science"
      href={(id) => `#/admin/groups/${id}`}
      label="Groups"
    >
      <Detail id="data-science" />
    </MasterDetail>
  ),
};

// Without room for both, the list sits above the details.
export const Narrow: Story = {
  render: () => (
    <div className="max-w-md">
      <Chosen initial="finance" />
    </div>
  ),
};

// Nothing chosen yet.
export const NothingChosen: Story = {
  render: () => (
    <MasterDetail items={GROUPS} value={undefined} onValueChange={() => {}} label="Groups">
      <p className="text-sm text-muted-foreground">Choose a group to see who is in it.</p>
    </MasterDetail>
  ),
};
