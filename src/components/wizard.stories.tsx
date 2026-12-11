import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, waitFor, within } from "storybook/test";
import { UploadIcon } from "lucide-react";
import { Button } from "@/ui/button";
import { PageHeader } from "./page-header";
import { Stepper, WizardFooter, WizardFrame, type WizardStep } from "./wizard";

const meta: Meta<typeof WizardFrame> = { title: "Patterns/WizardFrame", component: WizardFrame };
export default meta;
type Story = StoryObj<typeof WizardFrame>;

const STEPS: readonly WizardStep[] = [
  { id: "file", label: "File" },
  { id: "preview", label: "Preview" },
  { id: "columns", label: "Table and columns" },
  { id: "load", label: "Load" },
];

function Import({ start = "file", locked = false }: { start?: string; locked?: boolean }) {
  const [step, setStep] = useState(start);
  const index = STEPS.findIndex((item) => item.id === step);
  const last = index === STEPS.length - 1;
  return (
    <div>
      <PageHeader
        title="New import"
        description="The file is read on the server. Nothing is written to the database until the last step."
      />
      <WizardFrame
        steps={STEPS}
        current={step}
        onStepChange={setStep}
        {...(locked ? { canVisit: () => false } : {})}
        footer={
          <WizardFooter
            {...(index === 0
              ? { onCancel: () => {} }
              : { onBack: () => setStep(STEPS[index - 1]!.id) })}
            locked={locked}
          >
            {last ? (
              <Button disabled={locked}>
                <UploadIcon /> {locked ? "Loading 12,408 rows" : "Load 12,408 rows"}
              </Button>
            ) : (
              <Button onClick={() => setStep(STEPS[index + 1]!.id)}>Continue</Button>
            )}
          </WizardFooter>
        }
      >
        <p className="text-sm">The body of the step named {STEPS[index]!.label}.</p>
      </WizardFrame>
    </div>
  );
}

export const FirstStep: Story = { render: () => <Import /> };

export const MiddleStep: Story = { render: () => <Import start="columns" /> };

export const LastStep: Story = { render: () => <Import start="load" /> };

// While the work runs, no step can be gone to.
export const Locked: Story = { render: () => <Import start="load" locked /> };

// Continue moves to the next step, and focus to its body.
export const AfterContinue: Story = {
  render: () => <Import />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "Continue" }));
    const body = canvas.getByRole("region", { name: "Step 2 of 4: Preview" });
    await waitFor(() => expect(body).toHaveFocus());
  },
};

// The steps alone, as in a dialog, and in a width where they wrap.
export const StepperAlone: Story = {
  render: () => (
    <div className="grid gap-6">
      <Stepper steps={STEPS.slice(0, 2)} current="preview" onStepChange={() => {}} />
      <div className="max-w-xs">
        <Stepper steps={STEPS} current="columns" onStepChange={() => {}} />
      </div>
    </div>
  ),
};
