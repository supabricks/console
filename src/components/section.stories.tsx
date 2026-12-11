import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@/ui/button";
import { Chip } from "@/ui/chip";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/ui/table";
import { Section, SectionStack } from "./section";

const meta: Meta<typeof Section> = { title: "Patterns/Section", component: Section };
export default meta;
type Story = StoryObj<typeof Section>;

export const Default: Story = {
  args: {
    title: "Connection",
    children: <p className="text-sm">Connect with any PostgreSQL client.</p>,
  },
};

export const WithDescriptionAndActions: Story = {
  args: {
    title: "Backups",
    tag: <Chip>3</Chip>,
    description: "A backup is a copy of every branch at one moment. Restoring one makes a new branch.",
    actions: <Button variant="outline">Back up now</Button>,
    children: <p className="text-sm">The last backup finished on 14 November 2026 at 09:41 UTC.</p>,
  },
};

// A table fills the box edge to edge, its outer cells in line with the title.
export const Flush: Story = {
  args: {
    title: "Branches",
    flush: true,
    children: (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Created</TableHead>
            <TableHead className="text-right">Size</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow>
            <TableCell className="font-mono">main</TableCell>
            <TableCell>14 August 2026</TableCell>
            <TableCell className="text-right tabular">1.2 GB</TableCell>
          </TableRow>
          <TableRow>
            <TableCell className="font-mono">preview-checkout</TableCell>
            <TableCell>2 November 2026</TableCell>
            <TableCell className="text-right tabular">48 MB</TableCell>
          </TableRow>
        </TableBody>
      </Table>
    ),
  },
};

// Sections stack down a page, 28 pixels apart.
export const Stacked: Story = {
  render: () => (
    <SectionStack>
      <Section title="General">
        <p className="text-sm">The name and the folder of the project.</p>
      </Section>
      <Section title="Compute" description="What a database gets when it starts.">
        <p className="text-sm">Small, 2 vCPU and 8 GB of memory.</p>
      </Section>
    </SectionStack>
  ),
};

export const LongContent: Story = {
  args: {
    title: "Everything that this project needs before it can be installed on another machine",
    description:
      "The folder is what you version, package and move. It declares the databases, the migrations, the saved queries, the notebooks and the Python environment, and nothing outside it is needed to build the project again from an empty machine.",
    actions: (
      <>
        <Button variant="outline">Export</Button>
        <Button>Install</Button>
      </>
    ),
    children: <p className="text-sm">PostgreSQL 17, Spark SQL, notebooks, shared datasets.</p>,
  },
  decorators: [
    (Story) => (
      <div className="max-w-lg">
        <Story />
      </div>
    ),
  ],
};
