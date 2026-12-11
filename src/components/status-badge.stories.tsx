import type { Meta, StoryObj } from "@storybook/react-vite";
import { SeverityBadge } from "./severity-badge";
import { STATUSES } from "./status";
import type { StatusName } from "./status";
import { StatusBadge } from "./status-badge";

const meta: Meta<typeof StatusBadge> = { title: "Patterns/StatusBadge", component: StatusBadge };
export default meta;
type Story = StoryObj<typeof StatusBadge>;

const names = Object.keys(STATUSES) as StatusName[];

// Every status the console has a word for, each with its colour and mark.
export const Vocabulary: Story = {
  render: () => (
    <ul className="grid max-w-2xl grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-4">
      {names.map((name) => (
        <li key={name}>
          <StatusBadge status={name} />
        </li>
      ))}
    </ul>
  ),
};

// The word alone, in its colour: for a line of text or a dense table.
export const TextOnly: Story = {
  render: () => (
    <ul className="grid max-w-2xl grid-cols-2 gap-x-8 gap-y-2 sm:grid-cols-4">
      {names.map((name) => (
        <li key={name}>
          <StatusBadge textOnly status={name} />
        </li>
      ))}
    </ul>
  ),
};

// Other words for a status, and states that are not in the list.
export const InThePagesWords: Story = {
  render: () => (
    <div className="grid gap-2">
      <StatusBadge status="suspended">Suspended after 5 minutes idle</StatusBadge>
      <StatusBadge tone="warning">Changed since install</StatusBadge>
      <StatusBadge tone="info" mark="hollow">
        Not installed yet
      </StatusBadge>
      <StatusBadge tone="neutral" mark="hollow">
        No longer declared, kept
      </StatusBadge>
      <StatusBadge textOnly tone="danger">
        Refused by the policy
      </StatusBadge>
    </div>
  ),
};

// Severity is a word and a square: filled for critical, hollow for a
// warning, and quieter once the alert is over.
export const Severity: Story = {
  render: () => (
    <div className="grid gap-2">
      <SeverityBadge severity="critical" />
      <SeverityBadge severity="warning" />
      <SeverityBadge muted severity="critical" />
      <SeverityBadge muted severity="warning" />
    </div>
  ),
};
