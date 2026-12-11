import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { PlayIcon, SquareIcon } from "lucide-react";
import { Badge } from "@/ui/badge";
import { Button } from "@/ui/button";
import { Input } from "@/ui/input";
import { Label } from "@/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";
import { Callout } from "../callout";
import { DangerAction, DangerZone } from "../danger-zone";
import { PageHeader } from "../page-header";
import { Section, SectionStack } from "../section";
import { SettingList, SettingRow } from "../setting-row";

// A proving page of wave 2: the project's settings page, assembled from the
// page furniture alone, on sample values. It is here to show that the
// patterns make a whole page between them, and what is still missing.
const meta: Meta = {
  title: "Proving pages/Project settings",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      // The padded page of the shell.
      <div className="mx-auto max-w-[1240px] px-8 py-7">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj;

const SERVICES = [
  { name: "PostgreSQL storage", detail: "3 processes on the server", state: "Running" },
  { name: "Analytical engine", detail: "Starts on demand", state: "Idle" },
  { name: "Catalog", detail: "1 process on the server", state: "Running" },
  { name: "Notebook service", detail: "Not installed on this server", state: "Unavailable" },
];

function ProjectSettings({ stopped: initiallyStopped = false }: { stopped?: boolean }) {
  const [name, setName] = useState("sales-analytics");
  const [readOnly, setReadOnly] = useState(true);
  const [rows, setRows] = useState("200");
  const [zone, setZone] = useState("utc");
  const [stopped, setStopped] = useState(initiallyStopped);
  return (
    <>
      <PageHeader
        title="Settings"
        description="The name, preferences and services of sales-analytics, and how to delete it."
      />
      {stopped && (
        <Callout
          variant="banner"
          tone="warning"
          title="This project is stopped."
          className="mb-5"
          action={
            <Button size="sm" variant="outline" onClick={() => setStopped(false)}>
              <PlayIcon /> Start project
            </Button>
          }
        >
          Data is kept. Connections, sync and jobs are paused until you start it again.
        </Callout>
      )}
      <SectionStack>
        <Section title="General">
          <div className="grid gap-5">
            <div className="flex flex-wrap items-end gap-3">
              <div className="grid min-w-0 flex-1 basis-64 gap-1.5">
                <Label htmlFor="project-name">Name</Label>
                <Input
                  id="project-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </div>
              <Button variant="outline" disabled={name === "sales-analytics" || name === ""}>
                Rename
              </Button>
            </div>
            <SettingList>
              <SettingRow label="Created">14 August 2026</SettingRow>
              <SettingRow label="Definition">
                supabricks.toml, format 2, installed revision 3
              </SettingRow>
              <SettingRow label="Contains">
                4 databases, 2 sync pipelines, 6 notebooks, 3 jobs
              </SettingRow>
            </SettingList>
          </div>
        </Section>

        <Section
          title="Your preferences"
          description="These apply to you in this project and are kept in this browser."
        >
          <SettingList>
            <SettingRow
              label="SQL editor starts read-only"
              description="Writing needs a switch in the editor each time."
            >
              {({ labelId, descriptionId }) => (
                <Switch
                  checked={readOnly}
                  onCheckedChange={setReadOnly}
                  aria-labelledby={labelId}
                  aria-describedby={descriptionId}
                />
              )}
            </SettingRow>
            <SettingRow label="Rows shown when browsing a table">
              {({ labelId }) => (
                <Select value={rows} onValueChange={setRows}>
                  <SelectTrigger size="sm" className="w-56 max-w-full" aria-labelledby={labelId}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["50", "100", "200", "500", "1000"].map((count) => (
                      <SelectItem key={count} value={count}>
                        {count}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </SettingRow>
            <SettingRow label="Show times in">
              {({ labelId }) => (
                <Select value={zone} onValueChange={setZone}>
                  <SelectTrigger size="sm" className="w-56 max-w-full" aria-labelledby={labelId}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="utc">UTC</SelectItem>
                    <SelectItem value="local">My time zone</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </SettingRow>
          </SettingList>
        </Section>

        <Section
          flush
          title="Services"
          description="The processes that run this project. They start on demand and restart themselves if they stop answering."
          actions={
            <Button variant="outline" onClick={() => setStopped(!stopped)}>
              {stopped ? (
                <>
                  <PlayIcon /> Start project
                </>
              ) : (
                <>
                  <SquareIcon /> Stop project
                </>
              )}
            </Button>
          }
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Service</TableHead>
                <TableHead>Where</TableHead>
                <TableHead className="w-32">State</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {SERVICES.map((service) => (
                <TableRow key={service.name}>
                  <TableCell className="font-medium">{service.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {stopped && service.state !== "Unavailable" ? "Not running" : service.detail}
                  </TableCell>
                  <TableCell>
                    <Badge variant={service.state === "Unavailable" ? "outline" : "secondary"}>
                      {stopped && service.state !== "Unavailable" ? "Stopped" : service.state}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Section>

        <Callout variant="note" title="Limits are shared by every project on this server">
          Two analytical session slots, one incremental capture, one disk. A project cannot yet be
          given its own share.
        </Callout>

        <DangerZone>
          <DangerAction
            title="Delete this project"
            description="Removes its databases and every branch, its analytical tables, notebooks, jobs and secrets. finance-ops reads a dataset this project publishes and would lose it."
            action="Delete project"
            onAction={() => {}}
          />
        </DangerZone>
      </SectionStack>
    </>
  );
}

export const Default: Story = { render: () => <ProjectSettings /> };

// The page with its banner: a condition of the whole page, under the header.
export const Stopped: Story = { render: () => <ProjectSettings stopped /> };

// Stopping the project from its section shows the banner, and starting it
// from the banner takes it away.
export const StopAndStart: Story = {
  render: () => <ProjectSettings />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Stop project" }));
    await expect(canvas.getByText("This project is stopped.")).toBeVisible();
    await expect(canvas.getAllByText("Stopped")).toHaveLength(3);
    const banner = canvasElement.querySelector<HTMLElement>('[data-variant="banner"]')!;
    await userEvent.click(within(banner).getByRole("button", { name: "Start project" }));
    await expect(canvas.queryByText("This project is stopped.")).not.toBeInTheDocument();
  },
};
