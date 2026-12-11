import type { Meta, StoryObj } from "@storybook/react-vite";
import { Progress } from "@/ui/progress";
import { Timeline, TimelineItem } from "./timeline";

const meta: Meta<typeof Timeline> = {
  title: "Patterns/Timeline",
  component: Timeline,
  decorators: [
    (Story) => (
      <div className="max-w-lg">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Timeline>;

// Something running: two steps done, one in progress with its bar, one to
// come.
export const Running: Story = {
  render: () => (
    <Timeline label="Load">
      <TimelineItem state="done" title="Send the file to the server" sub="48 MiB" />
      <TimelineItem
        state="done"
        title="Check it against the approved columns"
        sub="Same bytes, same options as the preview"
      />
      <TimelineItem
        state="active"
        title="Copy rows into the new table"
        sub="264,000 of about 412,000 rows, 64%"
      >
        <Progress value={64} aria-label="Rows copied" className="max-w-md" />
      </TimelineItem>
      <TimelineItem state="pending" title="Commit" sub="All rows become visible at once" />
    </Timeline>
  ),
};

export const Finished: Story = {
  render: () => (
    <Timeline label="Load">
      <TimelineItem state="done" title="Send the file to the server" sub="48 MiB" />
      <TimelineItem state="done" title="Check it against the approved columns" />
      <TimelineItem state="done" title="Copy rows into the new table" sub="412,019 rows" />
      <TimelineItem state="done" title="Commit" sub="All rows became visible at 14:02:11" />
    </Timeline>
  ),
};

// The step that failed says why, in the server's words.
export const Failed: Story = {
  render: () => (
    <Timeline label="Load">
      <TimelineItem state="done" title="Send the file to the server" sub="48 MiB" />
      <TimelineItem state="done" title="Check it against the approved columns" />
      <TimelineItem
        state="failed"
        title="Copy rows into the new table"
        error={
          'Row 3: "12,40" is not a valid numeric(12,2) for column total.\nThe load was stopped. No table was created and no rows were written.'
        }
      />
      <TimelineItem state="pending" title="Commit" />
    </Timeline>
  ),
};

// Things that happened, with no state of their own.
export const Events: Story = {
  render: () => (
    <Timeline label="What happened">
      <TimelineItem title="Replication lag passed 5 minutes" sub="Oct 10, 13:58" />
      <TimelineItem title="Alert opened and sent to #data-oncall" sub="Oct 10, 14:05" />
      <TimelineItem
        title="Acknowledged by Priya Raman, who noted that the source database was being resized at the time"
        sub="Oct 10, 14:11"
      />
      <TimelineItem title="Lag back under 30 seconds" sub="Oct 10, 14:26" />
    </Timeline>
  ),
};

export const OneStep: Story = {
  render: () => (
    <Timeline label="Restore">
      <TimelineItem state="active" title="Waiting for a session slot" sub="Queued 12 s ago" />
    </Timeline>
  ),
};
