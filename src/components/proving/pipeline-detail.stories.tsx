import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, within } from "storybook/test";
import { DatabaseIcon, LayersIcon, PauseIcon, RefreshCwIcon, TableIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { TooltipProvider } from "@/ui/tooltip";
import { Callout } from "../callout";
import { CodeBlock } from "../code-block";
import { CopyField } from "../copy-field";
import { DataTable } from "../data-table";
import type { DataTableColumn } from "../data-table";
import { FlowDiagram, FlowEdge, FlowNode } from "../flow-diagram";
import { KeyValue, KeyValueList } from "../key-value-list";
import { Meter } from "../meter";
import { MetricChart } from "../metric-chart";
import { PageHeader } from "../page-header";
import { Pager } from "../pager";
import { RowList, RowListItem } from "../row-list";
import { Section, SectionStack } from "../section";
import { SeverityBadge } from "../severity-badge";
import { StackedBar } from "../stacked-bar";
import { Stat, StatStrip } from "../stat";
import { StatusBadge } from "../status-badge";
import type { StatusName } from "../status";
import { Timeline, TimelineItem } from "../timeline";

// A proving page of wave 3: one pipeline that copies a database's changes
// to analytical tables. Everything on it is something to read: where the
// data is, how far behind, what ran and what went wrong.
const meta: Meta = {
  title: "Proving pages/Pipeline detail",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <TooltipProvider>
        <div className="mx-auto max-w-[1240px] px-8 py-7">
          <Story />
        </div>
      </TooltipProvider>
    ),
  ],
};
export default meta;
type Story = StoryObj;

interface Run {
  readonly id: string;
  readonly state: StatusName;
  readonly started: string;
  readonly took: string;
  readonly rows: string;
  readonly version: string;
}

const RUNS: readonly Run[] = [
  { id: "run_9f31", state: "running", started: "09:14:02", took: "12 s so far", rows: "1,204", version: "1,205" },
  { id: "run_9f30", state: "succeeded", started: "09:13:02", took: "41 s", rows: "18,440", version: "1,204" },
  { id: "run_9f2f", state: "succeeded", started: "09:12:02", took: "38 s", rows: "17,912", version: "1,203" },
  { id: "run_9f2e", state: "failed", started: "09:11:02", took: "4 s", rows: "0", version: "1,202" },
  { id: "run_9f2d", state: "skipped", started: "09:10:02", took: "0 s", rows: "0", version: "1,202" },
];

const RUN_COLUMNS: readonly DataTableColumn<Run>[] = [
  { id: "id", header: "Run", cell: (run) => <span className="font-mono">{run.id}</span> },
  { id: "state", header: "Status", cell: (run) => <StatusBadge status={run.state} /> },
  { id: "started", header: "Started", cell: (run) => <span className="tabular">{run.started}</span> },
  { id: "took", header: "Took", cell: (run) => run.took, align: "end" },
  { id: "rows", header: "Rows", cell: (run) => run.rows, align: "end" },
  { id: "version", header: "Table version", cell: (run) => run.version, align: "end" },
];

// Lag over the last half hour, in seconds: steady, with one spell behind.
const LAG = Array.from({ length: 30 }, (_, at) => ({
  t: `09:${String(at).padStart(2, "0")}`,
  lag: Math.round((3.2 + Math.sin(at / 3) * 0.9 + (at > 17 && at < 22 ? 5.5 : 0)) * 10) / 10,
}));
const ROWS = Array.from({ length: 30 }, (_, at) => ({
  t: `09:${String(at).padStart(2, "0")}`,
  // One run in the half hour failed and published nothing.
  rows: at === 11 ? 0 : Math.round(17_500 + Math.cos(at / 4) * 2_400),
}));

const CONFIG = `{
  "source": { "database": "checkout", "branch": "main", "publication": "supabricks_sync" },
  "target": { "catalog": "lake", "schema": "checkout" },
  "mode": "continuous",
  "freshness_target_seconds": 10
}`;

function Pipeline({ blocked = false }: { blocked?: boolean }) {
  return (
    <>
      <PageHeader
        title="checkout to lake"
        identifier="pl_7c41e0a2"
        status={<StatusBadge status={blocked ? "blocked" : "running"} />}
        meta={[
          { label: "Mode", value: "Continuous" },
          { label: "Freshness target", value: "10 s" },
          { label: "Tables", value: "4" },
          { label: "Created", value: "14 August 2026" },
        ]}
        actions={
          <>
            <Button variant="outline">
              <PauseIcon /> Pause
            </Button>
            <Button variant={blocked ? "default" : "outline"}>
              <RefreshCwIcon /> Resync
            </Button>
          </>
        }
      />
      {blocked && (
        <Callout
          variant="banner"
          tone="destructive"
          title="Publishing is blocked."
          className="mb-5"
          link={{ href: "#runs", label: "See the failed run" }}
        >
          A column changed type in PostgreSQL. A resync copies the table again.
        </Callout>
      )}
      <SectionStack>
        <Section
          title="Where the data is"
          description="Lag is measured, not promised. Observed just now."
        >
          <FlowDiagram label="How checkout reaches the analytical tables">
            <FlowNode
              tone="oltp"
              icon={<DatabaseIcon />}
              kind="PostgreSQL"
              title="checkout / main"
              sub="at 0/3A1F2C8"
              mono
              href="#/databases/checkout"
            />
            <FlowEdge tone="oltp" label="Capture" sub="caught up" />
            <FlowNode
              icon={<LayersIcon />}
              kind="Captured changes"
              title={blocked ? "412 MB waiting" : "2.1 MB waiting"}
              sub="to 0/3A1F2C8"
              mono
            />
            {blocked ? (
              <FlowEdge stopped label="Publish" sub="Blocked: needs a resync" />
            ) : (
              <FlowEdge tone="olap" label="Publish" sub="4.2 s behind" />
            )}
            <FlowNode
              tone="olap"
              icon={<TableIcon />}
              kind="Delta tables"
              title="4 tables"
              sub="version 1,204"
              href="#/catalog/lake/checkout"
            />
          </FlowDiagram>
        </Section>

        <StatStrip>
          <Stat label="Behind PostgreSQL" value={blocked ? "14 min" : "4.2 s"} sub="target 10 s" />
          <Stat label="Rows in the last hour" value="1.06 M" spark={ROWS.map((point) => point.rows)} />
          <Stat label="Runs today" value="554" sub="1 failed, 1 skipped" />
          <Stat label="Table version" value="1,204" />
        </StatStrip>

        <div className="grid gap-5 @container lg:grid-cols-2">
          <MetricChart
            title="Lag behind PostgreSQL"
            value={blocked ? "14 min" : "4.2 s"}
            unit="s"
            kind="line"
            data={LAG}
            series={[{ key: "lag", label: "Lag", color: "var(--olap)" }]}
            target={{ value: 10, label: "Target 10 s" }}
          />
          <MetricChart
            title="Rows published a minute"
            value="17,912"
            data={ROWS}
            series={[{ key: "rows", label: "Rows", color: "var(--oltp)" }]}
          />
        </div>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
          <Section title="Runs" flush>
            <DataTable
              flush
              caption="Runs"
              rows={RUNS}
              columns={RUN_COLUMNS}
              getRowId={(run) => run.id}
              empty="No runs yet"
              footer={<Pager from={1} to={5} total={554} noun="Runs" onNext={() => {}} />}
            />
          </Section>
          <Section title="The run in progress" tag={<span className="font-mono">run_9f31</span>}>
            <Timeline label="Steps of run_9f31">
              <TimelineItem state="done" title="Read changes" sub="1,204 rows, 2.1 MB, 3 s" />
              <TimelineItem state="done" title="Write files" sub="2 Parquet files, 6 s" />
              {blocked ? (
                <TimelineItem
                  state="failed"
                  title="Commit the table version"
                  sub="Failed after 4 s"
                  error="orders.total is numeric(12,2) in PostgreSQL and double in the table"
                />
              ) : (
                <TimelineItem state="active" title="Commit the table version" sub="3 s so far" />
              )}
              <TimelineItem state="pending" title="Confirm to PostgreSQL" />
            </Timeline>
          </Section>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <Section title="Space">
            <div className="grid gap-5">
              <Meter
                label="Changes kept in PostgreSQL"
                value={blocked ? 412 : 2.1}
                max={500}
                valueText={blocked ? "412 MB of 500 MB" : "2.1 MB of 500 MB"}
                threshold={{ at: 400, label: "PostgreSQL stops keeping changes at 500 MB" }}
              />
              <StackedBar
                label="Storage of the analytical tables"
                legend
                format={(value) => `${value} GB`}
                parts={[
                  { label: "Current data", value: 38, color: "var(--olap)" },
                  { label: "History, 7 days", value: 9, color: "var(--oltp)" },
                ]}
              />
            </div>
          </Section>
          <Section title="Open alerts" flush>
            <RowList label="Open alerts">
              <RowListItem
                lead={<SeverityBadge severity={blocked ? "critical" : "warning"} />}
                title={blocked ? "Publishing is blocked" : "Lag passed its target for 4 minutes"}
                sub="checkout to lake"
                trail="09:22"
                href="#alert-1"
              />
              <RowListItem
                lead={<SeverityBadge severity="warning" muted />}
                title="One run failed and was tried again"
                sub="run_9f2e"
                trail="09:11"
                href="#alert-2"
              />
            </RowList>
          </Section>
        </div>

        <Section title="Settings" description="What the pipeline was created with.">
          <div className="grid gap-5 lg:grid-cols-2">
            <KeyValueList>
              <KeyValue label="Source">checkout / main</KeyValue>
              <KeyValue label="Publication" mono>
                supabricks_sync
              </KeyValue>
              <KeyValue label="Target" mono>
                lake.checkout
              </KeyValue>
              <KeyValue label="Mode">Continuous</KeyValue>
              <KeyValue label="Freshness target">10 seconds</KeyValue>
            </KeyValueList>
            <div className="grid content-start gap-3">
              <CopyField label="Pipeline ID" value="pl_7c41e0a2" />
              <CodeBlock code={CONFIG} copyLabel="Copy the configuration" />
            </div>
          </div>
        </Section>
      </SectionStack>
    </>
  );
}

export const Running: Story = {
  render: () => <Pipeline />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The page reads in the order of the flow, and each part has a name.
    await expect(
      canvas.getByRole("list", { name: "How checkout reaches the analytical tables" }),
    ).toBeVisible();
    await expect(canvas.getByRole("table", { name: "Runs" })).toBeVisible();
    await expect(canvas.getByRole("list", { name: "Steps of run_9f31" })).toBeVisible();
    await expect(canvas.getByRole("meter", { name: "Changes kept in PostgreSQL" })).toBeVisible();
  },
};

// The same page when the pipeline is blocked: a banner, a broken edge, a
// failed step, and a meter past its mark.
export const Blocked: Story = { render: () => <Pipeline blocked /> };
