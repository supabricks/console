import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@/ui/button";
import { NotFound, PageError, PageLoading, Unavailable } from "./page-states";

const meta: Meta = { title: "Patterns/Page states" };
export default meta;
type Story = StoryObj;

export const Loading: Story = { render: () => <PageLoading /> };

export const Error: Story = {
  render: () => (
    <PageError onRetry={() => {}}>The server did not answer. Your work is not affected.</PageError>
  ),
};

// With what support would ask for, and a second way out.
export const ErrorWithDetail: Story = {
  render: () => (
    <PageError
      onRetry={() => {}}
      detail={"GET /api/v1/databases/checkout\n503 engine_unavailable\nrequest 7f3a9c21"}
      action={
        <Button variant="outline" asChild>
          <a href="#/databases">All databases</a>
        </Button>
      }
    >
      The database checkout did not answer.
    </PageError>
  ),
};

export const ErrorWhileRetrying: Story = {
  render: () => (
    <PageError onRetry={() => {}} retrying>
      The server did not answer.
    </PageError>
  ),
};

export const PageNotFound: Story = {
  render: () => (
    <NotFound
      action={
        <Button asChild>
          <a href="#/overview">Go to the overview</a>
        </Button>
      }
    />
  ),
};

// A thing that does not exist, as opposed to an address that matches nothing.
export const ThingNotFound: Story = {
  render: () => (
    <NotFound
      title="No database named checkout-eu"
      action={
        <Button asChild>
          <a href="#/databases">All databases</a>
        </Button>
      }
    >
      It may have been renamed or deleted.
    </NotFound>
  ),
};

export const NotOffered: Story = {
  render: () => (
    <Unavailable title="Notebooks are not available on this server">
      This server runs without the notebook service. Whoever runs the server can turn it on.
    </Unavailable>
  ),
};

export const NotPermitted: Story = {
  render: () => (
    <Unavailable
      title="You do not have access to the audit log"
      action={
        <Button variant="outline" asChild>
          <a href="#/overview">Go to the overview</a>
        </Button>
      }
    >
      It is open to people with the role Administrator.
    </Unavailable>
  ),
};
