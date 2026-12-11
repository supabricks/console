import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "./table";

const meta: Meta<typeof Table> = { title: "Primitives/Table", component: Table };
export default meta;
type Story = StoryObj<typeof Table>;

const ROWS = [
  ["main", "PostgreSQL 17", "4.2 GiB"],
  ["preview-checkout", "PostgreSQL 17", "4.2 GiB"],
  ["restore-2026-11-14", "PostgreSQL 16", "3.9 GiB"],
] as const;

export const Complete: Story = {
  render: () => (
    <Table>
      <TableCaption>Branches of the database</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Branch</TableHead>
          <TableHead>Engine</TableHead>
          <TableHead className="text-right">Size</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {ROWS.map(([branch, engine, size], index) => (
          <TableRow key={branch} data-state={index === 1 ? "selected" : undefined}>
            <TableCell className="font-medium">{branch}</TableCell>
            <TableCell>{engine}</TableCell>
            <TableCell className="tabular text-right">{size}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={2}>Total</TableCell>
          <TableCell className="tabular text-right">12.3 GiB</TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  ),
};

export const Empty: Story = {
  render: () => (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Branch</TableHead>
          <TableHead>Engine</TableHead>
          <TableHead className="text-right">Size</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <TableRow>
          <TableCell colSpan={3} className="h-20 text-center text-muted-foreground">
            No branches yet.
          </TableCell>
        </TableRow>
      </TableBody>
    </Table>
  ),
};

// Cells do not wrap: a table wider than its place scrolls sideways inside it.
export const Wide: Story = {
  render: () => (
    <div className="w-96 border border-dashed border-border">
      <Table>
        <TableHeader>
          <TableRow>
            {["Query", "Calls", "Mean time", "Rows", "Shared blocks read"].map((head) => (
              <TableHead key={head}>{head}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="font-mono">
              select * from public.orders_archive where created_at &gt; $1
            </TableCell>
            <TableCell className="tabular">18,204</TableCell>
            <TableCell className="tabular">12.4 ms</TableCell>
            <TableCell className="tabular">1,204,118</TableCell>
            <TableCell className="tabular">88,412</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    </div>
  ),
};
