import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, userEvent, within } from "storybook/test";
import { Button } from "@/ui/button";
import { NameField } from "./name-field";
import { nameProblem } from "./name-rule";
import type { NameRule } from "./name-rule";

const meta: Meta<typeof NameField> = {
  title: "Patterns/NameField",
  component: NameField,
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
};
export default meta;
type Story = StoryObj<typeof NameField>;

const DATABASE: NameRule = {
  pattern: /^[a-z][a-z0-9_-]{0,62}$/,
  words: "Lowercase letters, digits, hyphens and underscores, starting with a letter. Up to 63 characters.",
};
const TAKEN = ["checkout", "analytics", "billing"];

function Field({
  start = "",
  showProblem = false,
  error,
}: {
  start?: string;
  showProblem?: boolean;
  error?: string;
}) {
  const [name, setName] = useState(start);
  return (
    <NameField
      label="Database name"
      value={name}
      onChange={setName}
      rule={DATABASE}
      taken={TAKEN}
      takenMessage={(taken) => `A database called ${taken} already exists in this project.`}
      showProblem={showProblem}
      error={error}
      placeholder="orders"
    />
  );
}

export const Empty: Story = { render: () => <Field /> };

export const Valid: Story = { render: () => <Field start="orders-eu" /> };

// Said once the field has been left, not while the name is typed.
export const BreaksTheRule: Story = {
  render: () => <Field start="Orders EU" showProblem />,
};

export const InUse: Story = { render: () => <Field start="checkout" showProblem /> };

// What the server said of a name the field thought was fine.
export const RefusedByTheServer: Story = {
  render: () => <Field start="orders" error="A database called orders is being deleted. Try again in a minute, or use another name." />,
};

function Create() {
  const [name, setName] = useState("");
  const [pressed, setPressed] = useState(false);
  const [made, setMade] = useState<string | null>(null);
  const problem = nameProblem(name, DATABASE, TAKEN);
  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        setPressed(true);
        if (problem === null) setMade(name);
      }}
    >
      <NameField
        label="Database name"
        value={name}
        onChange={setName}
        rule={DATABASE}
        taken={TAKEN}
        showProblem={pressed}
      />
      <div className="flex items-center gap-3">
        <Button type="submit">Create database</Button>
        <output className="text-xs text-muted-foreground">{made ? `Created ${made}` : ""}</output>
      </div>
    </form>
  );
}

// The page asks the same rule whether to go on, so the button and the
// field cannot disagree. Nothing is said while the name is typed; pressing
// the button with a bad name says what is wrong.
export const InAForm: Story = {
  render: () => <Create />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const field = canvas.getByRole("textbox", { name: "Database name" });
    await userEvent.type(field, "Billing");
    await expect(field).not.toHaveAttribute("aria-invalid");
    await userEvent.click(canvas.getByRole("button", { name: "Create database" }));
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await expect(canvas.getByText("The name does not follow this rule.")).toBeVisible();
    await userEvent.clear(field);
    await userEvent.type(field, "billing");
    await expect(canvas.getByText("billing already exists.")).toBeVisible();
    await userEvent.type(field, "-eu");
    await expect(field).not.toHaveAttribute("aria-invalid");
    await userEvent.click(canvas.getByRole("button", { name: "Create database" }));
    await expect(canvas.getByText("Created billing-eu")).toBeVisible();
  },
};
