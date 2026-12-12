import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@/ui/button";
import { Callout } from "./callout";
import { FormSummaryAside, FormWithSummary } from "./form-summary";
import { Section } from "./section";

const meta: Meta<typeof FormSummaryAside> = {
  title: "Patterns/FormSummaryAside",
  component: FormSummaryAside,
};
export default meta;
type Story = StoryObj<typeof FormSummaryAside>;

function Form() {
  return (
    <>
      <Section title="What to run">
        <p className="text-sm">A saved query or a notebook.</p>
      </Section>
      <Section title="When">
        <p className="text-sm">On a schedule, or after a sync.</p>
      </Section>
      <Section title="Who to tell">
        <p className="text-sm">People and groups to notify when a run fails.</p>
      </Section>
    </>
  );
}

function Summary({ ready = true }: { ready?: boolean }) {
  return (
    <FormSummaryAside footer={<Button disabled={!ready}>Create job</Button>}>
      {ready ? (
        <p className="leading-relaxed">
          Runs <span className="font-medium">rollups/orders.sql</span> on Spark, every day at 02:00
          UTC, as <span className="font-mono text-[12.5px]">svc-reporting</span>.
        </p>
      ) : (
        <p className="text-muted-foreground">Choose what to run.</p>
      )}
      {ready && (
        <div>
          <div className="mb-1 text-muted-foreground">Next runs (UTC)</div>
          <ul className="tabular grid gap-0.5">
            <li>15 November 2026 at 02:00</li>
            <li>16 November 2026 at 02:00</li>
            <li>17 November 2026 at 02:00</li>
          </ul>
        </div>
      )}
    </FormSummaryAside>
  );
}

export const BesideAForm: Story = {
  render: () => (
    <FormWithSummary aside={<Summary />}>
      <Form />
    </FormWithSummary>
  ),
};

// Before the form can be submitted.
export const NotReady: Story = {
  render: () => (
    <FormWithSummary aside={<Summary ready={false} />}>
      <Form />
    </FormWithSummary>
  ),
};

// A warning about what the form would do belongs in the summary.
export const WithAWarning: Story = {
  render: () => (
    <div className="max-w-xs">
      <FormSummaryAside footer={<Button>Create job</Button>}>
        <p className="leading-relaxed">
          Runs <span className="font-medium">rollups/orders.sql</span> on Spark, after each sync.
        </p>
        <Callout tone="warning" className="px-3 py-2.5">
          The service account is missing access. Every run will be refused until it is granted.
        </Callout>
      </FormSummaryAside>
    </div>
  ),
};

// Without room for both, the summary follows the form.
export const Narrow: Story = {
  render: () => (
    <div className="max-w-md">
      <FormWithSummary aside={<Summary />}>
        <Form />
      </FormWithSummary>
    </div>
  ),
};
