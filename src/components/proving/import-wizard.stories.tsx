import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { Button } from "@/ui/button";
import { Checkbox } from "@/ui/checkbox";
import { Input } from "@/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/ui/select";
import { Switch } from "@/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";
import { Callout } from "../callout";
import { ConsequenceList } from "../consequence-list";
import { FileDropzone } from "../file-dropzone";
import { fileSize } from "../file-rules";
import { FormField } from "../form-field";
import { KeyValue, KeyValueList } from "../key-value-list";
import { Meter } from "../meter";
import { NameField } from "../name-field";
import { nameProblem } from "../name-rule";
import type { NameRule } from "../name-rule";
import { PageHeader } from "../page-header";
import { SegmentedControl } from "../segmented-control";
import { Timeline, TimelineItem } from "../timeline";
import { WizardFooter, WizardFrame } from "../wizard";

// A proving page of wave 4: the import of a file into a new table, as its
// page would have it. A wizard whose steps are a dropzone, fields that
// change a preview, a name with a rule beside a table of columns to edit,
// and a last step that says what will happen and then shows it happening.
const meta: Meta = {
  title: "Proving pages/Import wizard",
  parameters: { layout: "fullscreen" },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[1240px] px-8 py-7">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj;

const STEPS = [
  { id: "file", label: "File" },
  { id: "preview", label: "Preview" },
  { id: "columns", label: "Table and columns" },
  { id: "load", label: "Load" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

const RULES = {
  extensions: [".csv", ".tsv", ".json", ".jsonl", ".parquet"],
  maxBytes: 100 * 1024 * 1024,
};

const TABLE: NameRule = {
  pattern: /^[a-z_][a-z0-9_]{0,62}$/,
  words: "Lowercase letters, digits and underscores, starting with a letter or an underscore.",
};
const TABLES = ["customers", "orders"];
const TYPES = ["bigint", "numeric", "text", "timestamptz", "boolean"];

interface Column {
  readonly source: string;
  readonly name: string;
  readonly type: string;
  readonly nullable: boolean;
  readonly use: boolean;
  readonly note?: string;
}

const COLUMNS: Column[] = [
  {
    source: "Order ID",
    name: "order_id",
    type: "bigint",
    nullable: false,
    use: true,
  },
  {
    source: "Placed at",
    name: "placed_at",
    type: "timestamptz",
    nullable: false,
    use: true,
  },
  {
    source: "Customer",
    name: "customer",
    type: "text",
    nullable: true,
    use: true,
  },
  {
    source: "Amount",
    name: "amount",
    type: "numeric",
    nullable: false,
    use: true,
    note: "3 of 1,000 sampled values use a comma for the decimal point",
  },
  {
    source: "Status",
    name: "status",
    type: "text",
    nullable: false,
    use: true,
  },
];

const PREVIEW = [
  ["10482", "2026-10-01 08:14:02+00", "Northwind Traders", "129.00", "shipped"],
  ["10483", "2026-10-01 08:15:40+00", "", "12,40", "paid"],
  ["10484", "2026-10-01 08:19:11+00", "Contoso", "58.20", "refunded"],
];

const ROWS = 48_210;
const count = (value: number) => value.toLocaleString("en-US");

type Phase = "idle" | "loading" | "stopped" | "loaded";

function Wizard({
  at = "file",
  file: startFile,
  columns: startColumns = COLUMNS,
  table: startTable = "",
  phase: startPhase = "idle",
  uploadError,
}: {
  at?: StepId;
  file?: { name: string; size: number };
  columns?: Column[];
  table?: string;
  phase?: Phase;
  uploadError?: string;
}) {
  const [step, setStep] = useState<StepId>(at);
  const [file, setFile] = useState(startFile);
  const [separator, setSeparator] = useState(",");
  const [empty, setEmpty] = useState("NULL");
  const [header, setHeader] = useState(true);
  const [branch, setBranch] = useState("main");
  const [table, setTable] = useState(startTable);
  const [columns, setColumns] = useState(startColumns);
  const [asked, setAsked] = useState(false);
  const [phase, setPhase] = useState<Phase>(startPhase);

  const used = columns.filter((column) => column.use);
  const twice = used
    .map((column) => column.name)
    .filter((name, index, all) => all.indexOf(name) !== index);
  const badColumn = used.find((column) => !TABLE.pattern.test(column.name));
  const columnsProblem =
    used.length === 0
      ? "Choose at least one column."
      : twice.length
        ? `Two columns are called ${twice[0]}. Column names must be different.`
        : badColumn
          ? `${badColumn.name || "A column without a name"} is not a name a column can have.`
          : undefined;
  const tableProblem = nameProblem(table, TABLE, TABLES);
  const risky = used.find((column) => column.note && column.type !== "text");
  const busy = phase === "loading";
  const order = STEPS.map((each) => each.id);
  const reached = order.indexOf(step);
  const patch = (source: string, change: Partial<Column>) =>
    setColumns(
      columns.map((column) => (column.source === source ? { ...column, ...change } : column)),
    );

  const next = () => {
    if (step === "columns" && (tableProblem || columnsProblem)) {
      setAsked(true);
      return;
    }
    setStep(order[reached + 1] ?? step);
  };

  return (
    <>
      <PageHeader
        title="New import"
        description="The file is read on the server. Nothing is written to the database until the last step, and then it is all or nothing."
      />
      <WizardFrame
        steps={STEPS}
        current={step}
        onStepChange={(id) => setStep(id as StepId)}
        canVisit={(id) => !busy && phase !== "loaded" && order.indexOf(id as StepId) <= reached}
        footer={
          phase === "loaded" ? undefined : (
            <WizardFooter
              {...(reached === 0
                ? { onCancel: () => setFile(undefined) }
                : { onBack: () => setStep(order[reached - 1] ?? step) })}
              locked={busy}
            >
              {step === "load" ? (
                <Button
                  disabled={busy}
                  aria-busy={busy || undefined}
                  onClick={() => setPhase("loading")}
                >
                  {phase === "stopped" ? "Try again" : `Load ${count(ROWS)} rows`}
                </Button>
              ) : (
                <Button disabled={!file} onClick={next}>
                  Continue
                </Button>
              )}
            </WizardFooter>
          )
        }
      >
        {step === "file" && (
          <div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-4">
            <FileDropzone
              hint="CSV, TSV, JSON, JSON Lines or Parquet, up to 100 MiB"
              rules={RULES}
              error={uploadError}
              onFile={(taken) => {
                setFile({ name: taken.name, size: taken.size });
                setTable(
                  taken.name
                    .replace(/\.[^.]+$/, "")
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "_"),
                );
                setStep("preview");
              }}
            />
            {file && (
              <p className="text-[0.8125rem] text-muted-foreground">
                Chosen: <span className="font-medium text-foreground">{file.name}</span>,{" "}
                {fileSize(file.size)}. Drop another to replace it.
              </p>
            )}
          </div>
        )}

        {step === "preview" && file && (
          <>
            <div className="flex flex-wrap items-start gap-4">
              <FormField label="Values are separated by" group>
                {() => (
                  <SegmentedControl
                    label="Values are separated by"
                    size="default"
                    value={separator}
                    onValueChange={setSeparator}
                    options={[
                      { value: ",", label: "Comma" },
                      { value: ";", label: "Semicolon" },
                      { value: "|", label: "Pipe" },
                      { value: "\t", label: "Tab" },
                    ]}
                  />
                )}
              </FormField>
              <FormField
                label="Treat as empty"
                hint="Separate several with commas."
                className="w-44"
              >
                {(field) => (
                  <Input
                    {...field.props}
                    value={empty}
                    onChange={(event) => setEmpty(event.target.value)}
                    placeholder="NULL, N/A"
                    className="font-mono text-[0.8125rem]"
                  />
                )}
              </FormField>
              <FormField label="First row is column names">
                {(field) => (
                  <Switch
                    {...field.props}
                    checked={header}
                    onCheckedChange={setHeader}
                    className="mt-1.5"
                  />
                )}
              </FormField>
              <div className="ml-auto text-right text-[0.8125rem]">
                <div className="font-medium">{file.name}</div>
                <div className="tabular text-muted-foreground">
                  {fileSize(file.size)}, about {count(ROWS)} rows
                </div>
              </div>
            </div>
            <div className="rounded-lg border">
              <Table aria-label="The first rows of the file">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12 text-right text-xs font-normal text-muted-foreground">
                      Row
                    </TableHead>
                    {COLUMNS.map((column, index) => (
                      <TableHead key={column.source} className="font-mono text-xs">
                        {header ? column.source : `column_${index + 1}`}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PREVIEW.map((row, index) => (
                    // oxlint-disable-next-line react/no-array-index-key
                    <TableRow key={index}>
                      <TableCell className="tabular text-right text-xs text-muted-foreground">
                        {index + (header ? 1 : 2)}
                      </TableCell>
                      {row.map((value, cell) => (
                        <TableCell
                          // oxlint-disable-next-line react/no-array-index-key
                          key={cell}
                          className={`max-w-64 truncate font-mono text-[0.8125rem] ${value ? "" : "text-muted-foreground"}`}
                        >
                          {value || "empty"}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="text-xs text-muted-foreground">
              The first rows as the server read them. If the columns look wrong, change the options
              above; the file does not need to be uploaded again.
            </p>
          </>
        )}

        {step === "columns" && file && (
          <>
            <div className="grid max-w-3xl gap-4 sm:grid-cols-3">
              <FormField label="Database">
                {(field) => (
                  <Select defaultValue="orders-db">
                    <SelectTrigger {...field.props} className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="orders-db">orders-db</SelectItem>
                      <SelectItem value="billing-db">billing-db</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              <FormField label="Branch">
                {(field) => (
                  <Select value={branch} onValueChange={setBranch}>
                    <SelectTrigger {...field.props} className="w-full font-mono text-[0.8125rem]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="main">main</SelectItem>
                      <SelectItem value="preview-checkout">preview-checkout</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              <NameField
                label="New table, in public"
                value={table}
                onChange={setTable}
                rule={TABLE}
                taken={TABLES}
                takenMessage={(name) =>
                  `A table called ${name} exists. An import makes a new table.`
                }
                showProblem={asked}
              />
            </div>
            {branch === "main" && (
              <Callout variant="note">
                You are importing into <span className="font-mono text-xs">main</span>. To try it
                first, make a branch and import there.
              </Callout>
            )}
            <div className="rounded-lg border">
              <Table
                aria-label="Columns"
                aria-describedby={asked && columnsProblem ? "columns-problem" : undefined}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">Use</TableHead>
                    <TableHead>In the file</TableHead>
                    <TableHead>Column name</TableHead>
                    <TableHead className="w-44">Type</TableHead>
                    <TableHead className="w-28">Can be empty</TableHead>
                    <TableHead>From the sample</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {columns.map((column) => {
                    const warn = column.note !== undefined && column.type !== "text";
                    const wrong =
                      asked &&
                      column.use &&
                      (twice.includes(column.name) || !TABLE.pattern.test(column.name));
                    return (
                      <TableRow key={column.source}>
                        <TableCell>
                          <Checkbox
                            checked={column.use}
                            onCheckedChange={(use) => patch(column.source, { use: use === true })}
                            aria-label={`Import ${column.source}`}
                          />
                        </TableCell>
                        <TableCell className="font-mono text-[0.8125rem] text-muted-foreground">
                          {column.source}
                        </TableCell>
                        <TableCell>
                          <Input
                            value={column.name}
                            disabled={!column.use}
                            aria-label={`Name for ${column.source}`}
                            aria-invalid={wrong || undefined}
                            aria-describedby={wrong ? "columns-problem" : undefined}
                            onChange={(event) => patch(column.source, { name: event.target.value })}
                            className="h-8 w-48 font-mono text-[0.8125rem]"
                          />
                        </TableCell>
                        <TableCell>
                          <Select
                            value={column.type}
                            disabled={!column.use}
                            onValueChange={(type) => patch(column.source, { type })}
                          >
                            <SelectTrigger
                              size="sm"
                              aria-label={`Type for ${column.source}`}
                              className="w-40 font-mono text-[0.8125rem]"
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {TYPES.map((type) => (
                                <SelectItem
                                  key={type}
                                  value={type}
                                  className="font-mono text-[0.8125rem]"
                                >
                                  {type}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={column.nullable}
                            disabled={!column.use}
                            onCheckedChange={(nullable) => patch(column.source, { nullable })}
                            aria-label={`${column.source} can be empty`}
                          />
                        </TableCell>
                        <TableCell className="text-[0.8125rem] whitespace-normal text-muted-foreground">
                          {warn ? (
                            <span className="text-foreground">
                              <span className="font-medium">Warning:</span> {column.note}
                            </span>
                          ) : column.note ? (
                            "Kept as text, so every value fits"
                          ) : (
                            "Every sampled value fits"
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <div aria-live="polite" className="empty:hidden">
              {asked && columnsProblem && (
                <Callout id="columns-problem" tone="destructive">
                  {columnsProblem}
                </Callout>
              )}
            </div>
            <p className="max-w-[90ch] text-xs text-muted-foreground">
              Types were guessed from the first 1,000 rows. A later row that does not fit its column
              stops the load and nothing is written, so when in doubt choose text and convert with
              SQL afterwards.
            </p>
          </>
        )}

        {step === "load" && file && (
          <div className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-5">
            <div className="rounded-lg border bg-card p-4">
              <KeyValueList layout="grid">
                <KeyValue label="File">{file.name}</KeyValue>
                <KeyValue label="Into" mono>
                  orders-db / {branch} / public.{table}
                </KeyValue>
                <KeyValue label="Rows">about {count(ROWS)}</KeyValue>
                <KeyValue label="Columns">
                  {used.length} of {columns.length}
                </KeyValue>
                <KeyValue label="Size">{fileSize(file.size)}</KeyValue>
              </KeyValueList>
            </div>

            {phase === "idle" && (
              <>
                {risky && (
                  <Callout
                    tone="warning"
                    title="This load is likely to stop"
                    action={
                      <Button variant="outline" size="sm" onClick={() => setStep("columns")}>
                        Change the column
                      </Button>
                    }
                  >
                    {risky.note} in <span className="font-mono text-xs">{risky.name}</span>, which
                    is set to {risky.type}.
                  </Callout>
                )}
                <ConsequenceList
                  label="What happens"
                  items={[
                    "The file is sent to the server and checked against the columns you approved.",
                    <>
                      A new table <span className="font-mono text-xs">public.{table}</span> is
                      created and the rows are copied into it in one transaction.
                    </>,
                    "If any row does not fit its column, the load stops and nothing is written.",
                  ]}
                />
              </>
            )}

            {phase !== "idle" && (
              <Timeline label="The load">
                <TimelineItem
                  state="done"
                  title="Send the file to the server"
                  sub={fileSize(file.size)}
                />
                <TimelineItem
                  state="done"
                  title="Check it against the approved columns"
                  sub="Same bytes, same options as the preview"
                />
                <TimelineItem
                  state={phase === "loading" ? "active" : phase === "stopped" ? "failed" : "done"}
                  title="Copy rows into the new table"
                  sub={phase === "loading" ? undefined : `about ${count(ROWS)} rows`}
                  error={
                    phase === "stopped"
                      ? `Row 3: "12,40" is not a valid ${risky?.type ?? "numeric"} for column ${risky?.name ?? "amount"}.\nThe load was stopped. No table was created and no rows were written.`
                      : undefined
                  }
                >
                  {phase === "loading" && (
                    <Meter
                      label="Rows copied"
                      value={30_854}
                      max={ROWS}
                      valueText={`${count(30_854)} of about ${count(ROWS)} rows`}
                      className="max-w-md"
                    />
                  )}
                </TimelineItem>
                <TimelineItem
                  state={phase === "loaded" ? "done" : "pending"}
                  title="Commit"
                  sub="All rows become visible at once"
                />
              </Timeline>
            )}

            {phase === "loaded" && (
              <Callout tone="success" title={`${count(ROWS)} rows loaded into public.${table}`}>
                The row count was confirmed against a receipt written in the same transaction. The
                uploaded file has been removed from the server.
              </Callout>
            )}
            {phase === "loaded" && (
              <div className="flex flex-wrap gap-2">
                <Button>Open the table</Button>
                <Button variant="outline">Query it</Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setFile(undefined);
                    setPhase("idle");
                    setStep("file");
                  }}
                >
                  Import another file
                </Button>
              </div>
            )}
          </div>
        )}
      </WizardFrame>
    </>
  );
}

const FILE = { name: "orders.csv", size: 4_404_019 };

// A file dropped on the zone, as Chrome would send it: the testing
// library's own drop does not carry a real file list.
const drop = (zone: HTMLElement, file: File) => {
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(file);
  zone.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
};

// The first step: nothing chosen, nowhere to go on to yet.
export const ChooseAFile: Story = { render: () => <Wizard /> };

// A file of a kind that is not taken, dropped on the zone.
export const FileRefused: Story = {
  render: () => <Wizard />,
  play: async ({ canvasElement }) => {
    const zone = within(canvasElement).getByRole("button", {
      name: /^Drop a file here/,
    });
    drop(zone, new File(["a"], "orders.xlsx"));
    await expect(
      await within(canvasElement).findByText("orders.xlsx is not a file this takes."),
    ).toBeVisible();
  },
};

export const UploadFailed: Story = {
  render: () => (
    <Wizard uploadError="orders.csv was not uploaded: the connection was lost at 62%. Choose it again." />
  ),
};

export const Preview: Story = {
  render: () => <Wizard at="preview" file={FILE} table="orders_2026" />,
};

export const Columns: Story = {
  render: () => <Wizard at="columns" file={FILE} table="orders_2026" />,
};

// Continue, pressed with a table name in use and two columns of one name:
// each is said where it is, and the wizard stays.
export const ColumnsWithProblems: Story = {
  render: () => (
    <Wizard
      at="columns"
      file={FILE}
      table="orders"
      columns={COLUMNS.map((column) =>
        column.source === "Customer" ? { ...column, name: "status" } : column,
      )}
    />
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    await userEvent.click(page.getByRole("button", { name: "Continue" }));
    await expect(
      page.getByText("A table called orders exists. An import makes a new table."),
    ).toBeVisible();
    await expect(
      page.getByText("Two columns are called status. Column names must be different."),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Name for Customer" })).toBeInvalid();
  },
};

export const ReadyToLoad: Story = {
  render: () => <Wizard at="load" file={FILE} table="orders_2026" />,
};

export const Loading: Story = {
  render: () => <Wizard at="load" file={FILE} table="orders_2026" phase="loading" />,
};

export const Stopped: Story = {
  render: () => <Wizard at="load" file={FILE} table="orders_2026" phase="stopped" />,
};

export const Loaded: Story = {
  render: () => (
    <Wizard
      at="load"
      file={FILE}
      table="orders_2026"
      phase="loaded"
      columns={COLUMNS.map((column) =>
        column.source === "Amount" ? { ...column, type: "text" } : column,
      )}
    />
  ),
};

// From a dropped file to the last step, as a person goes.
export const Walkthrough: Story = {
  render: () => <Wizard />,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    const zone = page.getByRole("button", { name: /^Drop a file here/ });
    drop(zone, new File(["id,total\n1,20\n"], "March Orders.csv"));
    // The file is taken and the wizard moves on by itself, with focus.
    const preview = await page.findByRole("region", {
      name: "Step 2 of 4: Preview",
    });
    await waitFor(() => expect(preview).toHaveFocus());
    await userEvent.click(page.getByRole("button", { name: "Continue" }));
    // The table's name was made from the file's.
    await expect(await page.findByRole("textbox", { name: "New table, in public" })).toHaveValue(
      "march_orders",
    );
    await userEvent.click(page.getByRole("button", { name: "Continue" }));
    await expect(await page.findByRole("region", { name: "Step 4 of 4: Load" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Load 48,210 rows" })).toBeEnabled();
  },
};
