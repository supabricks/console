import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { Stepper, WizardFooter, WizardFrame, type WizardStep } from "./wizard";

const STEPS: readonly WizardStep[] = [
  { id: "file", label: "File" },
  { id: "preview", label: "Preview" },
  { id: "load", label: "Load" },
];

function Wizard({ onCancel = () => {} }: { onCancel?: () => void }) {
  const [step, setStep] = useState("file");
  const index = STEPS.findIndex((item) => item.id === step);
  return (
    <WizardFrame
      steps={STEPS}
      current={step}
      onStepChange={setStep}
      footer={
        <WizardFooter
          {...(index === 0 ? { onCancel } : { onBack: () => setStep(STEPS[index - 1]!.id) })}
        >
          {index < 2 ? (
            <button onClick={() => setStep(STEPS[index + 1]!.id)}>Continue</button>
          ) : (
            <button>Load rows</button>
          )}
        </WizardFooter>
      }
    >
      <p>Body of {STEPS[index]!.label}</p>
    </WizardFrame>
  );
}

test("the steps are a named list with the current one marked", () => {
  render(<Stepper steps={STEPS} current="preview" onStepChange={() => {}} />);
  const list = screen.getByRole("list", { name: "Steps" });
  const items = within(list).getAllByRole("listitem");
  expect(items.map((item) => item.textContent)).toEqual([
    "File, done. Go back to this step",
    "2Preview",
    "3Load",
  ]);
  expect(items.map((item) => item.getAttribute("aria-current"))).toEqual([null, "step", null]);
});

test("only a step that is done is a button, and it goes back to that step", async () => {
  const onStepChange = vi.fn();
  render(<Stepper steps={STEPS} current="load" onStepChange={onStepChange} />);
  const buttons = screen.getAllByRole("button");
  expect(buttons.map((button) => button.textContent)).toEqual([
    "File, done. Go back to this step",
    "Preview, done. Go back to this step",
  ]);
  await userEvent.click(buttons[1]!);
  expect(onStepChange).toHaveBeenCalledExactlyOnceWith("preview");
});

test("the page can say which steps may be gone to, ahead as well as back", async () => {
  // Somebody went back from the last step to the first: the second is filled
  // in and may be returned to, the third may not be skipped to.
  const onStepChange = vi.fn();
  render(
    <Stepper
      steps={STEPS}
      current="file"
      onStepChange={onStepChange}
      canVisit={(id) => id === "preview"}
    />,
  );
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    "1File",
    "2Preview. Go to this step",
    "3Load",
  ]);
  await userEvent.click(screen.getByRole("button", { name: "Preview. Go to this step" }));
  expect(onStepChange).toHaveBeenCalledExactlyOnceWith("preview");
});

test("a stepper that allows no step has no buttons, and still says which are done", () => {
  render(<Stepper steps={STEPS} current="load" onStepChange={() => {}} canVisit={() => false} />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
    "File, done",
    "Preview, done",
    "3Load",
  ]);
});

test("the body is named by its step and takes focus when the step changes", async () => {
  render(<Wizard />);
  const first = screen.getByRole("region", { name: "Step 1 of 3: File" });
  expect(first).toHaveTextContent("Body of File");
  // Not when the wizard first appears: the page decides where focus starts.
  expect(first).not.toHaveFocus();

  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  const second = screen.getByRole("region", { name: "Step 2 of 3: Preview" });
  expect(second).toHaveTextContent("Body of Preview");
  expect(second).toHaveFocus();

  // Back through the footer, and back through the stepper.
  await userEvent.click(screen.getByRole("button", { name: "Back" }));
  expect(screen.getByRole("region", { name: "Step 1 of 3: File" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("region", { name: "Step 3 of 3: Load" })).toHaveFocus();
  await userEvent.click(screen.getByRole("button", { name: /^File, done/ }));
  expect(screen.getByRole("region", { name: "Step 1 of 3: File" })).toHaveFocus();
});

test("the first step offers Cancel, the others Back", async () => {
  const onCancel = vi.fn();
  render(<Wizard onCancel={onCancel} />);
  expect(screen.queryByRole("button", { name: "Back" })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(onCancel).toHaveBeenCalledOnce();
  await userEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.queryByRole("button", { name: "Cancel" })).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Back" })).toBeEnabled();
});

test("a locked footer does not go back, and its action is the caller's", async () => {
  const onBack = vi.fn();
  render(
    <WizardFooter onBack={onBack} locked>
      <button>Cancel import</button>
    </WizardFooter>,
  );
  const back = screen.getByRole("button", { name: "Back" });
  expect(back).toBeDisabled();
  await userEvent.click(back);
  expect(onBack).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Cancel import" })).toBeEnabled();
});

test("a wizard that has finished has no footer", () => {
  render(
    <WizardFrame steps={STEPS} current="load" onStepChange={() => {}} canVisit={() => false}>
      <p>12,408 rows loaded.</p>
    </WizardFrame>,
  );
  expect(document.querySelector('[data-slot="wizard-footer"]')).toBeNull();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: "Step 3 of 3: Load" })).toHaveTextContent(
    "12,408 rows loaded.",
  );
});
