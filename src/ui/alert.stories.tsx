import type { Meta, StoryObj } from "@storybook/react-vite";
import { CircleAlertIcon, InfoIcon } from "lucide-react";
import { Alert, AlertAction, AlertDescription, AlertTitle } from "./alert";
import { Button } from "./button";

const meta: Meta<typeof Alert> = {
  title: "Primitives/Alert",
  component: Alert,
  decorators: [
    (Story) => (
      <div className="grid max-w-xl gap-4">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Alert>;

export const Variants: Story = {
  render: () => (
    <>
      <Alert>
        <InfoIcon />
        <AlertTitle>Compute is suspended</AlertTitle>
        <AlertDescription>It resumes on the next connection.</AlertDescription>
      </Alert>
      <Alert variant="destructive">
        <CircleAlertIcon />
        <AlertTitle>The restore failed</AlertTitle>
        <AlertDescription>The branch is unchanged. No data was lost.</AlertDescription>
      </Alert>
    </>
  ),
};

export const WithoutIcon: Story = {
  render: () => (
    <>
      <Alert>
        <AlertTitle>Compute is suspended</AlertTitle>
        <AlertDescription>It resumes on the next connection.</AlertDescription>
      </Alert>
      <Alert>
        <AlertDescription>A description alone.</AlertDescription>
      </Alert>
      <Alert>
        <AlertTitle>A title alone</AlertTitle>
      </Alert>
    </>
  ),
};

export const WithAction: Story = {
  render: () => (
    <Alert>
      <InfoIcon />
      <AlertTitle>A newer engine version is available</AlertTitle>
      <AlertDescription>PostgreSQL 17.3 fixes two planner bugs.</AlertDescription>
      <AlertAction>
        <Button size="xs" variant="outline">
          Review
        </Button>
      </AlertAction>
    </Alert>
  ),
};

export const LongContent: Story = {
  render: () => (
    <Alert variant="destructive">
      <CircleAlertIcon />
      <AlertTitle>
        The sync of analytics-warehouse-production-eu-central.public.orders_archive stopped
      </AlertTitle>
      <AlertDescription>
        <p>
          The destination refused the batch because a column changed type from integer to text
          between two snapshots.
        </p>
        <p>
          See <a href="#runs">the last three runs</a> for the rows that were rejected.
        </p>
      </AlertDescription>
    </Alert>
  ),
};
