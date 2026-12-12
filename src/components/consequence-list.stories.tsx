import type { Meta, StoryObj } from "@storybook/react-vite";
import { ConsequenceList } from "./consequence-list";

const meta: Meta<typeof ConsequenceList> = { title: "Patterns/ConsequenceList", component: ConsequenceList };
export default meta;
type Story = StoryObj<typeof ConsequenceList>;

const ITEMS = [
  "The compute restarts once. 12 open connections are dropped and must reconnect.",
  "No data is moved or copied. Storage is unaffected.",
  "Transactions that are open are rolled back.",
];

export const Default: Story = {
  render: () => (
    <div className="max-w-md">
      <ConsequenceList items={ITEMS} />
    </div>
  ),
};

export const WithALabel: Story = {
  render: () => (
    <div className="max-w-md">
      <ConsequenceList label="What happens" items={ITEMS} />
    </div>
  ),
};

export const WithNames: Story = {
  render: () => (
    <div className="max-w-xs">
      <ConsequenceList
        items={[
          <>
            Branches made from it (<span className="font-mono text-xs">preview-checkout</span>,{" "}
            <span className="font-mono text-xs">staging</span>) are not changed.
          </>,
          <>
            The state it has now is kept as{" "}
            <span className="font-mono text-xs break-all">main-before-restore-20261008-091400</span>.
          </>,
        ]}
      />
    </div>
  ),
};
