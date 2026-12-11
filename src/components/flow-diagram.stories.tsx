import type { Meta, StoryObj } from "@storybook/react-vite";
import { DatabaseIcon, LayersIcon, TableIcon } from "lucide-react";
import { FlowDiagram, FlowEdge, FlowNode } from "./flow-diagram";

const meta: Meta<typeof FlowDiagram> = { title: "Patterns/FlowDiagram", component: FlowDiagram };
export default meta;
type Story = StoryObj<typeof FlowDiagram>;

const source = (
  <FlowNode
    tone="oltp"
    icon={<DatabaseIcon />}
    kind="PostgreSQL"
    title="checkout / main"
    sub="at 0/3A1F2C8"
    mono
  />
);
const target = (
  <FlowNode
    tone="olap"
    icon={<TableIcon />}
    kind="Delta tables"
    title="4 tables"
    sub="version 1,204"
    href="#catalog"
  />
);

// A pipeline: where the data is, what happens to it on the way, and how
// each step stands.
export const Pipeline: Story = {
  render: () => (
    <div className="max-w-4xl">
      <FlowDiagram label="How checkout reaches the analytical tables">
        {source}
        <FlowEdge tone="oltp" label="Capture" sub="caught up" />
        <FlowNode
          icon={<LayersIcon />}
          kind="Captured changes"
          title="2.1 MB waiting"
          sub="to 0/3A1F2C8"
          mono
        />
        <FlowEdge tone="olap" label="Publish" sub="4.2 s behind" />
        {target}
      </FlowDiagram>
    </div>
  ),
};

// An edge on which nothing moves has a broken line, and says so.
export const Stopped: Story = {
  render: () => (
    <div className="max-w-4xl">
      <FlowDiagram label="How checkout reaches the analytical tables">
        {source}
        <FlowEdge tone="oltp" label="Capture" sub="412 MB to read" />
        <FlowNode
          icon={<LayersIcon />}
          kind="Captured changes"
          title="412 MB waiting"
          sub="to 0/39C0118"
          mono
        />
        <FlowEdge stopped label="Publish" sub="Blocked: needs a resync" />
        {target}
      </FlowDiagram>
    </div>
  ),
};

// Two nodes and one edge that leaves one engine for the other.
export const OneStep: Story = {
  render: () => (
    <div className="max-w-2xl">
      <FlowDiagram label="How billing reaches the analytical tables">
        <FlowNode tone="oltp" kind="PostgreSQL" title="billing / main" href="#billing" />
        <FlowEdge tone="between" label="Full copy each run" sub="next at 02:00" />
        <FlowNode tone="olap" kind="Delta tables" title="2 tables" sub="version 88" href="#catalog" />
      </FlowDiagram>
    </div>
  ),
};

// Where something could be and is not.
export const NothingDownstream: Story = {
  render: () => (
    <div className="max-w-2xl">
      <FlowDiagram label="How scratch reaches the analytical tables">
        <FlowNode tone="oltp" kind="PostgreSQL" title="scratch / main" />
        <FlowEdge stopped sub="Not synced" />
        <FlowNode tone="missing" title="No analytical tables" />
      </FlowDiagram>
    </div>
  ),
};

// Lineage: plain arrows between named things.
export const Lineage: Story = {
  render: () => (
    <div className="max-w-4xl">
      <FlowDiagram label="Where lake.checkout.orders comes from and goes">
        <FlowNode tone="oltp" kind="PostgreSQL table" title="public.orders" sub="checkout / main" />
        <FlowEdge />
        <FlowNode tone="olap" kind="Delta table" title="lake.checkout.orders" sub="version 1,204" />
        <FlowEdge />
        <FlowNode kind="Notebook" title="Revenue by region" sub="2 readers" href="#notebook" />
      </FlowDiagram>
    </div>
  ),
};

// Without room for one line, the flow runs from top to bottom.
export const Narrow: Story = {
  render: () => (
    <div className="w-80">
      <FlowDiagram label="How checkout reaches the analytical tables">
        {source}
        <FlowEdge tone="oltp" label="Capture" sub="caught up" />
        <FlowNode icon={<LayersIcon />} kind="Captured changes" title="2.1 MB waiting" />
        <FlowEdge stopped label="Publish" sub="Paused" />
        {target}
      </FlowDiagram>
    </div>
  ),
};
