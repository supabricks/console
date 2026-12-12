import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "./button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "./card";

const meta: Meta<typeof Card> = {
  title: "Primitives/Card",
  component: Card,
  decorators: [
    (Story) => (
      <div className="grid w-96 gap-4">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof Card>;

export const Complete: Story = {
  render: () => (
    <Card>
      <CardHeader>
        <CardTitle>main</CardTitle>
        <CardDescription>The default branch of the database.</CardDescription>
        <CardAction>
          <Button size="sm" variant="outline">
            Open
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>Twelve tables, 4.2 GiB, last written two minutes ago.</CardContent>
      <CardFooter>
        <Button size="sm">Create branch</Button>
      </CardFooter>
    </Card>
  ),
};

export const Small: Story = {
  render: () => (
    <Card size="sm">
      <CardHeader>
        <CardTitle>Connections</CardTitle>
        <CardDescription>Open now</CardDescription>
      </CardHeader>
      <CardContent className="tabular text-2xl">18</CardContent>
    </Card>
  ),
};

export const ContentOnly: Story = {
  render: () => (
    <Card>
      <CardContent>A card with content and nothing else.</CardContent>
    </Card>
  ),
};

export const LongContent: Story = {
  render: () => (
    <Card>
      <CardHeader>
        <CardTitle>analytics-warehouse-production-eu-central-replica-for-reporting</CardTitle>
        <CardDescription>
          A read replica that the reporting team queries during the working day, kept one hour
          behind the primary on purpose.
        </CardDescription>
      </CardHeader>
      <CardContent>
        postgresql://reporting_readonly@ep-quiet-meadow-a1b2c3d4.eu-central-1.example.internal/analytics
      </CardContent>
    </Card>
  ),
};
